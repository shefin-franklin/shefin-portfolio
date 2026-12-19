import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { Account } from '../config/database.ts';
import { password } from '../schemas/input.ts';
import { removeAccount } from '../services/account-removal.ts';
import { assignedRole, sessionCookie } from '../services/identity.ts';
import { mailtrapConfig } from '../services/mailtrap.ts';
import { checkFactor } from '../services/security.ts';
import { options } from '../services/session.ts';
import { member } from '../services/tool-session.ts';
import { consumeCode, issueCode } from '../services/verification.ts';
import { derive, digest } from '../utils/crypto.ts';

const mail = mailtrapConfig(process.env);
const identity = z.strictObject({ member: z.string().length(64) });
const confirmation = identity.extend({
  confirm: z.literal('DELETE'),
  factor: z.string().trim().max(48).optional()
});
const passwordProof = confirmation.extend({ current: password });
const emailProof = confirmation.extend({ code: z.string().regex(/^\d{6}$/) });

// An address is never a deletion key. A password reset, promotion or new
// registration invalidates previously issued codes, even for the same email.
function deletionKey(account: Account) {
  return 'delete:' + digest(JSON.stringify([account.owner, account.version, account.appId]));
}

export const requireDeletableUser: RequestHandler = (req, res, next) => {
  // Protect configured owners and grants even if email verification is pending.
  if (assignedRole(req.account) !== 'User')
    return res.status(403).json({ error: 'Staff accounts require help from the site owner.' });
  if (identity.shape.member.parse(req.body?.member) !== member(req))
    return res.status(409).json({ error: 'Account changed. Reload the page before continuing.' });
  next();
};

export const sendDeletionCode: RequestHandler = async (req, res) => {
  identity.parse(req.body);
  const account = req.account;
  if (!account.socialOnly || !account.emailVerifiedAt)
    return res.status(400).json({ error: 'Email confirmation is unavailable for this account.' });
  const result = mail
    ? await issueCode(mail, account.email, req.application, deletionKey(account))
    : 'failed';
  if (result === 'cooldown')
    return res.status(429).json({ error: 'Check your inbox or wait a minute before resending.' });
  if (result === 'failed')
    return res.status(503).json({ error: 'Could not send a deletion code. Try again later.' });
  res.json({ ok: true });
};

export const deleteSelf: RequestHandler = async (req, res) => {
  const account = req.account;
  const input = (account.socialOnly ? emailProof : passwordProof).parse(req.body);
  if ('code' in input) {
    if (!account.emailVerifiedAt || !(await consumeCode(deletionKey(account), input.code)))
      return res.status(400).json({ error: 'Invalid or expired deletion code.' });
  } else if (
    !timingSafeEqual(await derive(input.current, account.salt), Buffer.from(account.hash, 'hex'))
  ) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  if (!(await checkFactor(account, input.factor ?? '')))
    return res.status(400).json({ error: 'Enter a fresh authenticator or recovery code.' });
  const status = await removeAccount(account);
  if (status === 'stale')
    return res.status(409).json({ error: 'Account changed. Reload and sign in again.' });
  res.locals.changedOwner = account.owner;
  res.clearCookie(sessionCookie(account.appId), options);
  res.status(status === 'pending' ? 202 : 200).json({ ok: true, pending: status === 'pending' });
};
