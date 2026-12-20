import { timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { accounts, accessSettings, db, type Account } from '../config/database.ts';
import { production } from '../config/env.ts';
import { password } from '../schemas/input.ts';
import { authorization, configuration, identify, type Provider } from '../services/providers.ts';
import { accountScope, reserved, teamRole } from '../services/identity.ts';
import { options, signIn } from '../services/session.ts';
import { checkFactor } from '../services/security.ts';
import { credentials, derive, digest, token } from '../utils/crypto.ts';
import { isAdmin } from '../shared/workflow.ts';
import { apps } from './applications.ts';

type Flow = {
  newsletter: boolean;
  _id: string;
  provider: Provider;
  appId?: string;
  next: string;
  expires: Date;
};
type Start = Flow & { kind: 'start'; browser: string; verifier: string };
type Step = Flow & {
  kind: 'step';
  confirmation: string;
  attempts: number;
  owner: string;
  version: string;
  subject: string;
  link: boolean;
  factor: boolean;
};
const flows = db.collection<Start | Step>('oauth_flows');
const cookie = (production ? '__Host-' : '') + 'oauth';
const stepCookie = cookie + '-step';
const timeout = 5 * 60000;
const base = (appId?: string) => (appId ? '/apps/' + appId : '/auth');
const destination = (a: Account, next: string) =>
  next || (isAdmin(teamRole(a)) ? '/admin' : base(a.appId) + '/account');
const valid = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const expired = { error: 'This sign-in has expired. Start again.' };

export const start: RequestHandler = async (req, res) => {
  const config = configuration(req.params.provider);
  if (!config)
    return res
      .status(404)
      .json({ error: 'This sign-in option is unavailable. Try another method.' });
  const next =
    !req.application &&
    typeof req.query.next === 'string' &&
    ['/auth/account', '/url-shortener', '/qr'].includes(req.query.next)
      ? req.query.next
      : '';
  const browser = token(),
    state = token(),
    verifier = token();
  await flows.insertOne({
    _id: digest(state),
    kind: 'start',
    newsletter:
      !req.application &&
      req.get('sec-fetch-site') === 'same-origin' &&
      req.query.newsletter === '1',
    provider: config.provider,
    browser: digest(browser),
    verifier,
    appId: req.application?.id,
    next,
    expires: new Date(Date.now() + timeout)
  });
  // Starting another sign-in cancels any unfinished confirmation in this browser.
  res
    .clearCookie(stepCookie, options)
    .cookie(cookie, browser, { ...options, maxAge: timeout })
    .redirect(303, authorization(config, state, verifier));
};

// Restore the application from server-held state, never a callback parameter.
async function restore(req: Request, res: Response, appId?: string) {
  if (!appId) return true;
  const app = await apps.findOne({ _id: appId });
  if (!app) return false;
  res.locals.appOwner = app.owner;
  req.application = { id: appId, name: app.name };
  return true;
}

export const callback: RequestHandler = async (req, res) => {
  res.set('Referrer-Policy', 'no-referrer');
  const config = configuration(req.params.provider);
  const { state, code } = req.query;
  const browser = req.cookies[cookie];
  const invalid = '/auth/sign-in?social=expired';
  if (!config || !valid(state) || !valid(browser)) return res.redirect(303, invalid);
  const flow = await flows.findOneAndDelete({
    _id: digest(state),
    kind: 'start',
    browser: digest(browser),
    provider: config.provider,
    expires: { $gt: new Date() }
  });
  if (flow?.kind !== 'start' || !(await restore(req, res, flow.appId)))
    return res.redirect(303, invalid);
  res.clearCookie(cookie, options);
  const fail = (reason: string) =>
    res.redirect(
      303,
      base(flow.appId) + '/sign-in?social=' + reason + (flow.next ? '&next=' + flow.next : '')
    );
  if (typeof code !== 'string' || !code || code.length > 2048) return fail('cancelled');
  let identity;
  try {
    identity = await identify(config, code, flow.verifier);
  } catch (error) {
    return fail(error instanceof z.ZodError ? 'identity' : 'unavailable');
  }
  res.locals.newsletter = flow.newsletter;
  const provider = config.provider;
  const scope = accountScope(req);
  const linked = await accounts.findOne({ ...scope, ['providers.' + provider]: identity.subject });
  const account = linked ?? (await accounts.findOne({ ...scope, email: identity.email }));
  if (!account) {
    const settings = await accessSettings.findOne({ _id: flow.appId ?? 'portfolio' });
    if (settings?.inviteOnly) return fail('invite');
    if (reserved(identity.email, flow.appId)) return fail('owner');
    const name = identity.name
      ?.replace(/[\p{Cc}\p{Bidi_Control}]/gu, '')
      .trim()
      .slice(0, 50);
    const created: Account = {
      _id: token(),
      owner: token(),
      email: identity.email,
      name: name && name.length >= 2 ? name : 'Member',
      createdAt: new Date(),
      emailVerifiedAt: new Date(),
      ...(flow.appId && { appId: flow.appId }),
      providers: { [provider]: identity.subject },
      socialOnly: true,
      ...(await credentials(token()))
    };
    try {
      await accounts.insertOne(created);
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) return fail('expired');
      throw error;
    }
    return signIn(req, res, created, destination(created, flow.next));
  }
  // A verified provider email may confirm an existing address only after
  // the account password and any second factor are checked below.
  if (account.suspended) return fail('restricted');
  if (account.invited) return fail('invite');
  if (account.setup && account.setup.until > new Date()) return fail('pending');
  if (account.email !== identity.email || (!linked && account.providers?.[provider]))
    return fail('mismatch');
  if (
    !account.emailVerifiedAt &&
    (linked || reserved(account.email, flow.appId) || account.access === 'Admin')
  )
    return fail('verify');
  if (!linked && account.socialOnly) return fail('password');
  if (linked && !account.factor) return signIn(req, res, account, destination(account, flow.next));
  const ticket = token();
  await flows.insertOne({
    _id: digest(ticket),
    kind: 'step',
    attempts: 0,
    confirmation: token(),
    newsletter: flow.newsletter,
    provider,
    subject: identity.subject,
    owner: account.owner,
    version: account.version,
    appId: flow.appId,
    link: !linked,
    factor: !!account.factor,
    next: flow.next,
    expires: new Date(Date.now() + timeout)
  });
  res.cookie(stepCookie, ticket, { ...options, maxAge: timeout }).redirect(303, '/auth/social');
};

function stepFilter(req: Request) {
  const key = req.cookies[stepCookie];
  return valid(key)
    ? { _id: digest(key), kind: 'step' as const, expires: { $gt: new Date() } }
    : null;
}
export const pending: RequestHandler = async (req, res) => {
  const filter = stepFilter(req);
  const step = filter && (await flows.findOne({ ...filter, attempts: { $lt: 5 } }));
  if (step?.kind !== 'step') return res.status(401).json(expired);
  res.json({
    confirmation: step.confirmation,
    next: step.next,
    provider: step.provider,
    link: step.link,
    factor: step.factor,
    base: base(step.appId)
  });
};

export const finish: RequestHandler = async (req, res) => {
  const filter = stepFilter(req);
  // Cookies are shared between tabs. Bind the form to the specific prompt it
  // displayed so a stale tab cannot complete a different provider or app login.
  const confirmation = req.body?.confirmation;
  if (!filter || !valid(confirmation)) return res.status(401).json(expired);
  const step = await flows.findOneAndUpdate(
    { ...filter, confirmation, attempts: { $lt: 5 } },
    { $inc: { attempts: 1 } }
  );
  if (step?.kind !== 'step' || !(await restore(req, res, step.appId)))
    return res.status(401).json(expired);
  const where = {
    ...accountScope(req),
    owner: step.owner,
    version: step.version,
    suspended: { $ne: true },
    invited: { $ne: true },
    $or: [{ setup: { $exists: false } }, { 'setup.until': { $lte: new Date() } }]
  };
  const account = await accounts.findOne(where);
  if (
    !account ||
    (!account.emailVerifiedAt &&
      (!step.link || reserved(account.email, step.appId) || account.access === 'Admin'))
  )
    return res.status(401).json(expired);
  if (step.link) {
    const input = password.parse(req.body?.password);
    if (!timingSafeEqual(await derive(input, account.salt), Buffer.from(account.hash, 'hex')))
      return res.status(403).json({ error: 'Check your current account password.' });
  }
  if (
    account.factor &&
    !(await checkFactor(account, z.string().trim().max(48).parse(req.body?.factor)))
  )
    return res.status(403).json({ error: 'Enter a fresh authenticator or recovery code.' });
  if (!(await flows.deleteOne(filter)).deletedCount) return res.status(401).json(expired);
  res.clearCookie(stepCookie, options);
  if (step.link) {
    const field = 'providers.' + step.provider;
    const saved = await accounts.updateOne(
      { ...where, [field]: { $exists: false } },
      {
        $set: {
          [field]: step.subject,
          ...(!account.emailVerifiedAt && { emailVerifiedAt: new Date() })
        }
      }
    );
    if (!saved.matchedCount) return res.status(409).json(expired);
  } else if (account.providers?.[step.provider] !== step.subject)
    return res.status(401).json(expired);
  res.locals.newsletter = step.newsletter;
  res.locals.nextPage = destination(account, step.next);
  await signIn(req, res, account);
};

// Removing a sign-in method requires a working alternative. Rotate the
// session version so old provider sessions and pending challenges end too.
export const disconnect: RequestHandler = async (req, res) => {
  const { provider, current, factor } = z
    .strictObject({
      provider: z.enum(['google', 'github']),
      current: password,
      factor: z.string().trim().max(48).optional()
    })
    .parse(req.body);
  const account = req.account;
  if (account.socialOnly || !account.providers?.[provider])
    return res.status(409).json({ error: 'Set a password first or refresh your account.' });
  if (!timingSafeEqual(await derive(current, account.salt), Buffer.from(account.hash, 'hex')))
    return res.status(403).json({ error: 'Check your password.' });
  if (account.factor && !(await checkFactor(account, factor ?? '')))
    return res.status(403).json({ error: 'Enter a fresh authenticator or recovery code.' });
  const version = token();
  const field = 'providers.' + provider;
  const saved = await accounts.updateOne(
    { owner: account.owner, version: account.version, [field]: account.providers[provider] },
    { $unset: { [field]: 1, reset: 1, until: 1, resetRequest: 1 }, $set: { version } }
  );
  if (!saved.matchedCount) return res.status(409).json(expired);
  await signIn(req, res, { ...account, version });
};
