import { listKeys, issueKey, revokeKey } from '../controllers/qr-keys.ts';
import { throttle as accountThrottle } from '../middleware/limits.ts';
import { sharedLimit } from '../middleware/shared-limit.ts';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAccount } from '../middleware/auth.ts';
import { toolSession } from '../controllers/workspace.ts';
import { sessionCookie } from '../services/identity.ts';
import {
  pauseCode,
  renameCode,
  listCodes,
  createCode,
  statusCode,
  openCode,
  revokeCode
} from '../controllers/qr.ts';
const throttle = (limit: number, scope?: string) =>
  rateLimit({
    ...(scope && sharedLimit(scope)),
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
qrRoutes.get('/keys', requireAccount, listKeys);
qrRoutes.post('/keys', requireAccount, accountThrottle, issueKey);
qrRoutes.delete('/keys/:keyId', throttle(20, 'qr-key-revoke'), requireAccount, revokeKey);
qrRoutes.post('/create', throttle(20, 'qr-create'), requireAccount, createCode);
qrRoutes.post('/mine', throttle(90), requireAccount, listCodes);
qrRoutes.post('/label', throttle(40, 'qr-label'), requireAccount, renameCode);
qrRoutes.post('/pause', throttle(40, 'qr-pause'), requireAccount, pauseCode);
qrRoutes.post('/status', throttle(180), statusCode);
qrRoutes.post('/open', throttle(90), openCode);
qrRoutes.post('/revoke', throttle(20, 'qr-revoke'), requireAccount, revokeCode);
