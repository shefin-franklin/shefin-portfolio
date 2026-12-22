import { enabledProviders } from '../services/providers.ts';
import { checkFactor } from '../services/security.ts';
import { requestReset, resetPassword } from '../services/recovery.ts';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { timingSafeEqual } from 'node:crypto';
import { accounts, newProfile, accessSettings } from '../models/account.ts';
import { mailtrapConfig } from '../services/mailtrap.ts';
import { accountKey, sessionCookie } from '../services/identity.ts';
import { signIn, options, endSession } from '../services/session.ts';
import { unauthorized } from '../middleware/auth.ts';
import { credentials, derive, token } from '../utils/crypto.ts';
import { email, password, login as loginInput } from '../schemas/input.ts';
import { consumeCode, issueCode } from '../services/verification.ts';
const mail = mailtrapConfig(process.env);
if (!mail)
  console.error(
    'Email unavailable. Check MAILTRAP_API_TOKEN, MAIL_FROM and APP_ORIGIN on the API server.'
  );
else if (mail.sandbox)
  console.warn('Mailtrap sandbox enabled. Remove MAILTRAP_INBOX_ID for live delivery.');
export const requestCode: RequestHandler = async (req, res) => {
  const id = email.parse(req.body?.email);
  if (!mail) {
    res.locals.incidentCode = 'MAIL_UNCONFIGURED';
    return res
      .status(503)
      .json({ error: 'Email verification is temporarily unavailable. Please try again later.' });
  }
  // Only disclose duplicate accounts after the caller proves email ownership.
  const status = await issueCode(mail, id, req.application);
  if (status === 'failed') {
    res.locals.incidentCode = 'MAIL_DELIVERY_FAILED';
    return res.status(503).json({ error: 'Could not send your code. Please try again.' });
  }
  if (status === 'cooldown')
    return res.status(429).json({
      sandbox: mail.sandbox,
      cooldown: true,
      error: 'A code was sent recently. Check your inbox or wait a minute.'
    });
  res.json({ ok: true, ...(mail.sandbox && { sandbox: true }) });
};
export const signup: RequestHandler = async (req, res) => {
  const input = loginInput
    .extend({ name: z.string().trim().min(2).max(50), code: z.string().regex(/^[0-9]{6}$/) })
    .parse(req.body);
  if (!(await consumeCode(accountKey(input.email, req.application?.id), input.code)))
    return res
      .status(400)
      .json({ error: 'Invalid or expired code. Check the latest email or request a new code.' });
  const account = {
    _id: token(),
    email: input.email,
    createdAt: new Date(),
    ...(req.application && { appId: req.application.id }),
    name: input.name,
    personal: newProfile(input.name),
    emailVerifiedAt: new Date(),
    owner: token(),
    ...(await credentials(input.password))
  };
  try {
    await accounts.insertOne(account);
  } catch (e) {
    if (e instanceof Error && 'code' in e && e.code === 11000)
      return res.status(409).json({ error: 'Unable to create account. Try signing in.' });
    throw e;
  }
  await signIn(req, res, account);
};
export const login: RequestHandler = async (req, res) => {
  const input = loginInput.parse(req.body);
  const account = await accounts.findOne({
    email: input.email,
    appId: req.application?.id ?? { $exists: false }
  });
  const key = await derive(input.password, account?.salt || token());
  if (
    !account ||
    account.socialOnly ||
    account.invited ||
    account.suspended ||
    !timingSafeEqual(key, Buffer.from(account.hash, 'hex'))
  )
    return res.status(401).json({ error: 'Incorrect email or password.' });
  if (account.factor) {
    if (!req.body.factor)
      return res
        .status(401)
        .json({ factorRequired: true, error: 'Enter an authenticator or recovery code.' });
    if (!(await checkFactor(account, z.string().trim().max(48).parse(req.body.factor))))
      return res
        .status(401)
        .json({ factorRequired: true, error: 'Invalid or already used code. Try a fresh code.' });
  }
  await signIn(req, res, account);
};
export const forgot: RequestHandler = async (req, res) => {
  const id = email.parse(req.body?.email);
  if (!mail) {
    res.locals.incidentCode = 'MAIL_UNCONFIGURED';
    return res
      .status(503)
      .json({ error: 'Email recovery is temporarily unavailable. Please try again later.' });
  }
  await requestReset(mail, id, req.application);
  res.json({ ok: true });
};
export const reset: RequestHandler = async (req, res) => {
  const input = z.object({ code: z.string().length(64), password }).parse(req.body);
  const result = await resetPassword(input, req.application?.id);
  if (result === 'conflict')
    return res
      .status(409)
      .json({ error: 'This address is unavailable. Contact your administrator.' });
  if (result) {
    res.locals.auditActor = result.email;
    res.locals.changedOwner = result.owner;
    return res.json({ ok: true });
  }
  res.status(400).json({ error: 'Invalid or expired reset link.' });
};
export const logout: RequestHandler = async (req, res) => {
  const cookie = sessionCookie(req.application?.id);
  const ended = await endSession(req);
  if (ended) {
    res.locals.endedSession = true;
    res.locals.changedOwner = ended.owner;
  }
  res.clearCookie(cookie, options).json({ ok: true });
};
export const changePassword: RequestHandler = async (req, res) => {
  const input = z
      .object({ current: password, password, factor: z.string().trim().max(48).optional() })
      .parse(req.body),
    a = req.account;
  if (a.socialOnly)
    return res.status(409).json({ error: 'Use password reset to set your first password.' });
  if (!timingSafeEqual(await derive(input.current, a.salt), Buffer.from(a.hash, 'hex')))
    return res.status(400).json({ error: 'Current password is incorrect.' });
  if (input.current === input.password)
    return res.status(400).json({ error: 'Choose a different password.' });
  if (a.factor && !(await checkFactor(a, input.factor ?? '')))
    return res.status(403).json({
      factorRequired: true,
      error: 'Enter a fresh authenticator or recovery code.'
    });
  const change = await credentials(input.password);
  const { _id } = a;
  const result = await accounts.updateOne(
    { _id, version: a.version },
    { $set: change, $unset: { resetRequest: 1, reset: 1, until: 1, setup: 1 } }
  );
  if (!result.matchedCount) return unauthorized(res);
  await signIn(req, res, { ...a, ...change });
};
export const registrationOpen: RequestHandler = async (req, res, next) => {
  const settings = await accessSettings.findOne({ _id: req.application?.id ?? 'portfolio' });
  if (settings?.inviteOnly)
    return res
      .status(403)
      .json({ error: 'Registration is by invitation only. Contact the administrator for access.' });
  next();
};
export const registration: RequestHandler = async (req, res) => {
  const settings = await accessSettings.findOne({ _id: req.application?.id ?? 'portfolio' });
  res.json({ inviteOnly: !!settings?.inviteOnly, providers: enabledProviders() });
};
