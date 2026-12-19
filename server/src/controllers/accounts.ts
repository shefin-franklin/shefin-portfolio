import type { RequestHandler, Request, Response } from 'express';
import { removeAccountLinks } from './short-links.ts';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { accounts, db, sessions, type Account } from '../config/database.ts';
import { assignableRoles, canManageAccount } from '../workflow.ts';
import {
  accountScope,
  reserved,
  assignedRole,
  teamRole,
  roleChange
} from '../services/identity.ts';
import { email } from '../schemas/input.ts';
import { token, digest } from '../utils/crypto.ts';
import { mailtrapConfig, sendAccountMail } from '../services/mailtrap.ts';
import { requestReset, ResetDeliveryError } from '../services/recovery.ts';

const mail = mailtrapConfig(process.env);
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
  role: z.never().optional()
});
const access = z.enum(assignableRoles).optional();
const creation = profile.extend({
  access,
  status: z.enum(['Active', 'Inactive']).default('Active')
});
type Profile = z.infer<typeof profile>;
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

function invitation(email: string) {
  const code = token();
  return { code, setup: { email, hash: digest(code), until: new Date(Date.now() + 86400000) } };
}

function grant(req: Request, access: Account['access']) {
  return access === 'Admin' ? { access, grantedBy: req.account.email } : {};
}
export const createAccount: RequestHandler = async (req, res) => {
  const { status, access, ...input } = creation.parse(req.body);
  if (access && req.application)
    return res.status(400).json({ error: 'Only portfolio accounts can be assigned a role.' });
  if (!canManageAccount(teamRole(req.account), access ?? 'User'))
    return res.status(403).json({ error: 'Only an owner can grant admin access.' });
  const suspended = status === 'Inactive';
  if (reserved(input.email, req.application?.id))
    return res.status(403).json({ error: 'Owner addresses are protected.' });
  if (!mail) return unavailable(res);
  const { code, setup } = invitation(input.email);
  const owner = token();
  if (res.locals) res.locals.auditTarget = input.email;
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
  if (
    await accounts.findOne({ ...accountScope(req), email: target, owner: { $ne: account.owner } })
  )
    return conflict(res);
  const { code, setup } = invitation(target);
  const filter = {
    owner: account.owner,
    version: account.version,
    email: account.email,
    'setup.hash': account.setup?.hash ?? { $exists: false },
    ...accountScope(req),
    ...(target !== account.email
      ? {
          access: { $ne: 'Admin' as const }
        }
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
  const scopeFilter = { ...accountScope(req), owner: z.string().min(1).parse(req.params.id) };
  const account = await accounts.findOne(scopeFilter);
  if (!account) return res.status(404).json({ error: 'Account not found.' });
  if (res.locals) {
    res.locals.auditTarget = account.email;
    res.locals.changedOwner = account.owner;
  }
  const currentRole = assignedRole(account);
  const actor = teamRole(req.account);
  // Protect invited and suspended admins as well as active ones.
  if (account.owner === req.account.owner || !canManageAccount(actor, currentRole))
    return res.status(403).json({ error: 'This account is protected.' });
  if (
    (req.body.expectedEmail !== undefined && req.body.expectedEmail !== account.email) ||
    (req.body.expectedAccess !== undefined && req.body.expectedAccess !== currentRole)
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
      return res.status(400).json({ error: 'Only portfolio accounts can be assigned a role.' });
    if (input.access && input.access !== currentRole && actor !== 'Owner')
      return res.status(403).json({ error: 'Only an owner can change account roles.' });
    if (target !== account.email && (currentRole === 'Admin' || input.access === 'Admin'))
      return res
        .status(409)
        .json({ error: 'Change the role to User before changing the email address.' });
    if (input.access && input.access !== currentRole) {
      if (account.setup && account.setup.email !== account.email)
        return res.status(409).json({ error: 'Resolve the pending email change first.' });
      const rights = roleChange(input.access, req.account.email);
      const result = await accounts.updateOne(
        {
          ...filter,
          email: account.email,
          'setup.email': account.setup?.email ?? { $exists: false }
        },
        {
          ...rights,
          $set: { ...changes, ...rights.$set }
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
    } catch (error) {
      if (action === 'reset' && !(error instanceof ResetDeliveryError)) throw error;
      return failed(res);
    }
  } else if (action === 'delete') {
    if (!(await accounts.deleteOne(filter)).deletedCount) return stale(res);
    const { _id } = account;
    await sessions.deleteMany({ email: _id });
    if (!account.appId)
      await Promise.all([
        db.collection('qr_codes').deleteMany({ creator: account.owner }),
        removeAccountLinks(account.owner)
      ]);
  } else {
    const result = await accounts.updateOne(filter, {
      $set: { version: token(), ...(action !== 'revoke' && { suspended: action === 'suspend' }) },
      $unset: { reset: 1, until: 1, setup: 1 }
    });
    if (!result.matchedCount) return stale(res);
  }
  res.json({ ok: true });
};
