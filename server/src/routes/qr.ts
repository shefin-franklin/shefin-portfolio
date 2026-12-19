import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAccount } from '../middleware/auth.ts';
import { toolSession } from '../services/tool-session.ts';
import { sessionCookie } from '../services/identity.ts';
import {
  pauseCode,
  listCodes,
  createCode,
  statusCode,
  openCode,
  revokeCode
} from '../controllers/qr.ts';
const throttle = (limit: number) =>
  rateLimit({
    windowMs: 60000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a minute.' }
  });

export const qrRoutes = Router();
qrRoutes.use((_req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});

// Guests can read shared codes and generate static images locally.
qrRoutes.get(
  '/session',
  (req, res, next) => {
    if (!req.cookies[sessionCookie()]) return res.json(null);
    return requireAccount(req, res, next);
  },
  toolSession
);
qrRoutes.post('/create', throttle(20), requireAccount, createCode);
qrRoutes.post('/mine', throttle(90), requireAccount, listCodes);
qrRoutes.post('/pause', throttle(40), requireAccount, pauseCode);
qrRoutes.post('/status', throttle(180), statusCode);
qrRoutes.post('/open', throttle(90), openCode);
qrRoutes.post('/revoke', throttle(20), requireAccount, revokeCode);
