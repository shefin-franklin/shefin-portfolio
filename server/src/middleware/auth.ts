import type { RequestHandler, Response } from 'express';
import { authenticate, cookie } from '../services/session.ts';
export const unauthorized = (res: Response) =>
  res.status(401).json({ error: 'Please sign in again.' });
export const requireAccount: RequestHandler = async (req, res, next) => {
  const jwt = req.cookies[cookie];
  const account = typeof jwt === 'string' && (await authenticate(jwt));
  if (!account) return unauthorized(res);
  req.account = account;
  next();
};

const admins = new Set(
  (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
);
export const requireAdmin: RequestHandler = (req, res, next) => {
  const { _id: email, emailVerifiedAt } = req.account;
  if (!emailVerifiedAt || !admins.has(email.toLowerCase()))
    return res.status(403).json({ error: 'Administrator access required.' });
  next();
};
