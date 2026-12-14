import type { RequestHandler, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { accounts, accessSettings, sessions, type Account } from '../config/database.ts';
import { roles } from '../workflow.ts';
import { reserved, teamRole } from '../services/identity.ts';
import { email } from '../schemas/input.ts';
import { token, digest } from '../utils/crypto.ts';
import { mailtrapConfig, sendAccountMail } from '../services/mailtrap.ts';
import { requestReset } from '../services/recovery.ts';

const mail = mailtrapConfig(process.env);
export const adminLimit = rateLimit({
  windowMs: 60000,
  limit: 30,
  keyGenerator: (req) => req.account.owner,
  message: { error: 'Too many actions. Wait a minute and try again.' }
});
const profile = z.object({
  name: z.string().trim().min(2).max(50),
  email,
  firstName: z.string().trim().min(1).max(50).optional(),
  lastName: z.string().trim().max(50).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[+()0-9 .-]{5,30}$/)
    .refine((value) => value.replace(/\D/g, '').length >= 5)
    .optional(),
  role: z.enum(['Developer', 'Designer', 'Manager', 'QA', 'DevOps', 'Product Owner']).optional()
});
const access = z.enum(roles).optional();
const creation = profile.extend({
  access,
  status: z.enum(['Active', 'Inactive']).default('Active')
});
type Profile = z.infer<typeof profile>;
const scope = (req: Request) => ({ appId: req.application?.id ?? { $exists: false } });
const settingsKey = (req: Request) => req.application?.id ?? 'portfolio';
const unavailable = (res: Response) =>
  res.status(503).json({ error: 'Configure Mailtrap and APP_ORIGIN on the API server first.' });
const failed = (res: Response) =>
  res
    .status(502)
    .json({ error: 'Mailtrap did not confirm delivery. Check the sender and try again.' });
const conflict = (res: Response) =>
  res.status(409).json({ error: 'This address is already registered in this application.' });
const stale = (res: Response) =>
  res.status(409).json({ error: 'The account changed. Refresh and try again.' });

export const changeRegistration: RequestHandler = async (req, res) => {
  const inviteOnly = z.boolean().parse(req.body?.inviteOnly);
  await accessSettings.updateOne(
    { _id: settingsKey(req) },
    { $set: { inviteOnly } },
    { upsert: true }
  );
  res.json({ ok: true });
};

export const listAccounts: RequestHandler = async (req, res) => {
  const { q, page, status, pageSize, order } = z
    .object({
      q: z.string().trim().max(254).default(''),
      order: z.enum(['asc', 'desc']).default('asc'),
      pageSize: z.coerce.number().int().min(1).max(50).default(25),
      page: z.coerce.number().int().min(1).max(100000).default(1),
      status: z.enum(['all', 'active', 'pending', 'suspended']).default('all')
    })
    .parse(req.query);
  const search = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const filters = {
    all: {},
    active: { suspended: { $ne: true }, invited: { $ne: true } },
    pending: { suspended: { $ne: true }, invited: true },
    suspended: { suspended: true }
  };
  const where = {
    ...scope(req),
    ...filters[status],
    ...(q && { $or: [{ name: search }, { email: search }, { 'setup.email': search }] })
  };
  const [rows, settings, total, active, pending, suspended] = await Promise.all([
    accounts
      .find(where, {
        projection: {
          email: 1,
          name: 1,
          firstName: 1,
          lastName: 1,
          phone: 1,
          grantedBy: 1,
          access: 1,
          accessRequest: 1,
          role: 1,
          owner: 1,
          appId: 1,
          emailVerifiedAt: 1,
          approval: 1,
          suspended: 1,
          invited: 1,
          createdAt: 1,
          lastLogin: 1,
          'setup.email': 1,
          'setup.until': 1,
          version: 1
        }
      })
      .sort({ name: order === 'desc' ? -1 : 1, _id: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize + 1)
      .toArray(),
    accessSettings.findOne({ _id: settingsKey(req) }),
    accounts.countDocuments(where),
    ...(['active', 'pending', 'suspended'] as const).map((key) =>
      accounts.countDocuments({ ...scope(req), ...filters[key] })
    )
  ]);
  const counts = await sessions
    .aggregate<{ _id: string; count: number }>([
      {
        $match: {
          ...scope(req),
          version: { $in: rows.map((row) => row.version) },
          expires: { $gt: new Date() }
        }
      },
      { $group: { _id: '$version', count: { $sum: 1 } } }
    ])
    .toArray();
  const online = new Map(counts.map(({ _id, count }) => [_id, count]));
  res.json({
    limited: teamRole(req.account) === 'Manager',
    total,
    more: rows.length > pageSize,
    counts: { active, pending, suspended },
    inviteOnly: !!settings?.inviteOnly,
    delivery: !mail ? 'off' : mail.sandbox ? 'sandbox' : 'live',
    items: rows.slice(0, pageSize).map((a) => ({
      id: a.owner,
      name: a.name,
      firstName: a.firstName,
      lastName: a.lastName,
      phone: a.phone,
      grantedBy: a.grantedBy,
      access: a.access,
      requestedAccess: a.accessRequest?.access,
      role: a.role,
      email: a.email,
      verified: !!a.emailVerifiedAt || !!a.approval,
      approvedBy: a.approval?.by,
      self: a.owner === req.account.owner,
      admin: reserved(a.email, a.appId),
      suspended: !!a.suspended,
      invited: !!a.invited,
      createdAt: a.createdAt,
      lastLogin: a.lastLogin,
      sessions: online.get(a.version) ?? 0,
      pendingEmail: a.setup?.email,
      expires: a.setup?.until
    }))
  });
};

function invitation(email: string) {
  const code = token();
  return { code, setup: { email, hash: digest(code), until: new Date(Date.now() + 86400000) } };
}

function grant(req: Request, access: Account['access']) {
  return access && access !== 'Member' ? { access, grantedBy: req.account.email } : {};
}
export const createAccount: RequestHandler = async (req, res) => {
  const { status, access, ...input } = creation.parse(req.body);
  if (access && req.application)
    return res.status(400).json({ error: 'Team roles are portfolio only.' });
  const suspended = status === 'Inactive';
  if (reserved(input.email, req.application?.id))
    return res.status(403).json({ error: 'Administrator addresses are protected.' });
  if (!mail) return unavailable(res);
  const { code, setup } = invitation(input.email);
  const owner = token();
  try {
    await accounts.insertOne({
      _id: token(),
      owner,
      ...input,
      ...grant(req, access),
      ...(req.application && { appId: req.application.id }),
      createdAt: new Date(),
      invited: true,
      suspended,
      ...(!suspended && { setup }),
      version: token(),
      salt: token(),
      hash: token()
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return conflict(res);
    throw error;
  }
  if (suspended) return res.status(201).json({ ok: true, emailed: false });
  try {
    await sendAccountMail(mail, input.email, req.application, { code });
  } catch {
    await accounts.deleteOne({ owner, invited: true, 'setup.hash': setup.hash });
    return failed(res);
  }
  res.status(201).json({ ok: true, emailed: true });
};

const command = z.discriminatedUnion('action', [
  profile.extend({ access, action: z.literal('edit') }),
  z.object({
    action: z.enum(['message', 'warning']),
    subject: z
      .string()
      .trim()
      .min(1)
      .max(140)
      .regex(/^[^\r\n]+$/),
    message: z.string().trim().min(1).max(5000)
  }),
  z.object({
    action: z.enum([
      'verify',
      'resend',
      'reset',
      'cancel',
      'suspend',
      'restore',
      'revoke',
      'delete'
    ])
  })
]);

async function sendSetup(
  req: Request,
  res: Response,
  account: Account,
  target: string,
  changes: Omit<Profile, 'email'>
) {
  if (!mail) return unavailable(res);
  if (account.suspended || reserved(target, account.appId))
    return res.status(403).json({ error: 'This address or account is protected.' });
  if (await accounts.findOne({ ...scope(req), email: target, owner: { $ne: account.owner } }))
    return conflict(res);
  const { code, setup } = invitation(target);
  const filter = {
    owner: account.owner,
    version: account.version,
    email: account.email,
    'setup.hash': account.setup?.hash ?? { $exists: false },
    ...scope(req),
    ...(target !== account.email
      ? { access: { $exists: false }, accessRequest: { $exists: false } }
      : {})
  };
  // Only activate the new link after the provider accepts the email.
  try {
    await sendAccountMail(mail, target, req.application, { code });
  } catch {
    return failed(res);
  }
  try {
    const result = await accounts.updateOne(filter, {
      $set: { ...changes, setup, ...(account.invited && { email: target }) },
      ...(account.invited && target !== account.email && { $unset: { approval: 1 } })
    });
    if (!result.matchedCount) return stale(res);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return conflict(res);
    throw error;
  }
  res.json({ ok: true, emailed: true });
}

export const manageAccount: RequestHandler = async (req, res) => {
  const input = command.parse(req.body);
  const { action } = input;
  const scopeFilter = { ...scope(req), owner: z.string().min(1).parse(req.params.id) };
  const account = await accounts.findOne(scopeFilter);
  if (!account) return res.status(404).json({ error: 'Account not found.' });
  if (reserved(account.email, account.appId) || account.owner === req.account.owner)
    return res.status(403).json({ error: 'Administrator accounts are protected.' });
  if (
    teamRole(req.account) === 'Manager' &&
    (req.application ||
      (!['verify', 'reset', 'warning'].includes(action) &&
        !(
          action === 'resend' &&
          account.invited &&
          (!account.setup || account.setup.email === account.email)
        )) ||
      ['Admin', 'Manager'].includes(account.access ?? '') ||
      account.accessRequest)
  )
    return res.status(403).json({ error: 'Outside manager permissions.' });
  if (
    (req.body.expectedEmail !== undefined && req.body.expectedEmail !== account.email) ||
    (req.body.expectedAccess !== undefined &&
      req.body.expectedAccess !== (account.access ?? 'Member'))
  )
    return stale(res);
  const filter = { ...scopeFilter, email: account.email, version: account.version };
  if (action === 'verify') {
    if (
      account.suspended ||
      account.emailVerifiedAt ||
      account.approval ||
      (account.setup && account.setup.email !== account.email)
    )
      return stale(res);
    const result = await accounts.updateOne(
      {
        ...filter,
        email: account.email,
        approval: { $exists: false },
        'setup.email': account.setup?.email ?? { $exists: false }
      },
      {
        $set: { approval: { by: req.account.email, at: new Date() }, version: token() },
        $unset: { reset: 1, until: 1 }
      }
    );
    if (!result.matchedCount) return stale(res);
    return res.json({ ok: true });
  }
  if (action === 'edit') {
    const { email: target, ...changes } = profile.parse(input);
    if (input.access && req.application)
      return res.status(400).json({ error: 'Team roles are portfolio only.' });
    if (
      target !== account.email &&
      (account.access || account.accessRequest || (input.access && input.access !== 'Member'))
    )
      return res
        .status(409)
        .json({ error: 'Remove team access and pending requests before changing email.' });
    if (input.access && (account.accessRequest || input.access !== (account.access ?? 'Member'))) {
      if (account.setup && account.setup.email !== account.email)
        return res.status(409).json({ error: 'Resolve the pending email change first.' });
      const rights = grant(req, input.access);
      const remove = input.access === 'Member';
      const result = await accounts.updateOne(
        {
          ...filter,
          email: account.email,
          'setup.email': account.setup?.email ?? { $exists: false },
          'accessRequest.id': account.accessRequest?.id ?? { $exists: false }
        },
        {
          $set: { ...changes, ...rights, version: token() },
          $unset: remove ? { access: 1, grantedBy: 1, accessRequest: 1 } : { accessRequest: 1 }
        }
      );
      if (!result.matchedCount) return stale(res);
      return res.json({ ok: true, emailed: false });
    }
    if (target !== account.email) return sendSetup(req, res, account, target, changes);
    if (!(await accounts.updateOne(filter, { $set: changes })).matchedCount) return stale(res);
  } else if (action === 'resend') {
    if (!account.invited && !account.setup) return stale(res);
    return sendSetup(req, res, account, account.setup?.email ?? account.email, {
      name: account.name
    });
  } else if (action === 'cancel') {
    if (account.invited || !account.setup) return stale(res);
    const cancelled = await accounts.updateOne(
      { ...filter, 'setup.hash': account.setup.hash },
      { $unset: { setup: 1 } }
    );
    if (!cancelled.matchedCount) return stale(res);
  } else if (action === 'warning' || action === 'message' || action === 'reset') {
    if (!mail) return unavailable(res);
    if (account.invited || (action !== 'reset' && !account.emailVerifiedAt && !account.approval))
      return res.status(409).json({ error: 'The account must be verified first.' });
    try {
      if (action === 'warning')
        await sendAccountMail(mail, account.email, req.application, {
          subject: 'Account warning · ' + input.subject,
          message: input.message
        });
      else if (action === 'message')
        await sendAccountMail(mail, account.email, req.application, input);
      else if (!(await requestReset(mail, account.email, req.application, account.owner)))
        return stale(res);
    } catch {
      return failed(res);
    }
  } else if (action === 'delete') {
    if (!(await accounts.deleteOne(filter)).deletedCount) return stale(res);
    const { _id } = account;
    await sessions.deleteMany({ email: _id });
  } else {
    const result = await accounts.updateOne(filter, {
      $set: { version: token(), ...(action !== 'revoke' && { suspended: action === 'suspend' }) },
      $unset: { reset: 1, until: 1, setup: 1 }
    });
    if (!result.matchedCount) return stale(res);
  }
  res.json({ ok: true });
};
