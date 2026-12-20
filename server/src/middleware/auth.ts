import type { RequestHandler, Response } from 'express';
import { isAdmin } from '../shared/workflow.ts';
import { teamRole, sessionCookie } from '../services/identity.ts';
import { authenticate } from '../services/session.ts';
export const unauthorized = (res: Response) =>
  res.status(401).json({ error: 'Please sign in again.' });
export const requireAccount: RequestHandler = async (req, res, next) => {
  const jwt = req.cookies[sessionCookie(req.application?.id)];
  const account = typeof jwt === 'string' && (await authenticate(jwt, req.application?.id));
  if (!account) return unauthorized(res);
  req.account = account;
  next();
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (!isAdmin(teamRole(req.account)))
    return res.status(403).json({ error: 'Administrator access required.' });
  next();
};
