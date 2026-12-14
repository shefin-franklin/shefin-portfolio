import { requestReset, resetPassword } from '../services/recovery.ts';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { timingSafeEqual } from 'node:crypto';
import { accounts } from '../config/database.ts';
import { mailtrapConfig } from '../services/mailtrap.ts';
import { accountKey, address, sessionCookie, administrator } from '../services/identity.ts';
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
  if (!mail)
    return res
      .status(503)
      .json({ error: 'Email verification is not configured. Contact your administrator.' });
  // Only disclose duplicate accounts after the caller proves email ownership.
  const status = await issueCode(mail, id, req.application);
  if (status === 'failed')
    return res.status(503).json({ error: 'Could not send your code. Please try again.' });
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
    _id: accountKey(input.email, req.application?.id),
    ...(req.application && { appId: req.application.id }),
    name: input.name,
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
  const account = await accounts.findOne({ _id: accountKey(input.email, req.application?.id) });
  const key = await derive(input.password, account?.salt || token());
  if (!account || account.suspended || !timingSafeEqual(key, Buffer.from(account.hash, 'hex')))
    return res.status(401).json({ error: 'Incorrect email or password.' });
  await signIn(req, res, account);
};
export const forgot: RequestHandler = async (req, res) => {
  const id = email.parse(req.body?.email);
  if (!mail)
    return res
      .status(503)
      .json({ error: 'Email recovery is not configured. Contact your administrator.' });
  await requestReset(mail, id, req.application);
  res.json({ ok: true });
};
export const reset: RequestHandler = async (req, res) => {
  const input = z.object({ code: z.string().length(64), password }).parse(req.body);
  if (await resetPassword(input, req.application?.id)) return res.json({ ok: true });
  res.status(400).json({ error: 'Invalid or expired reset link.' });
};
export const logout: RequestHandler = async (req, res) => {
  const cookie = sessionCookie(req.application?.id);
  await endSession(req);
  res.clearCookie(cookie, options).json({ ok: true });
};
export const me: RequestHandler = (req, res) =>
  res.json({
    name: req.account.name,
    email: address(req.account),
    admin: administrator(req.account)
  });
export const changePassword: RequestHandler = async (req, res) => {
  const input = z.object({ current: password, password }).parse(req.body),
    a = req.account;
  if (!timingSafeEqual(await derive(input.current, a.salt), Buffer.from(a.hash, 'hex')))
    return res.status(400).json({ error: 'Current password is incorrect.' });
  const change = await credentials(input.password);
  const { _id } = a;
  const result = await accounts.updateOne(
    { _id, version: a.version },
    { $set: change, $unset: { reset: 1, until: 1 } }
  );
  if (!result.matchedCount) return unauthorized(res);
  await signIn(req, res, { ...a, ...change });
};
export const profile: RequestHandler = async (req, res) => {
  const name = z.string().trim().min(2).max(50).parse(req.body?.name);
  const { _id } = req.account;
  const result = await accounts.updateOne(
    { _id, version: req.account.version },
    { $set: { name } }
  );
  if (!result.matchedCount) return unauthorized(res);
  res.json({ name });
};
