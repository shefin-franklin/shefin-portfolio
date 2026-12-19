import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createCode, statusCode, openCode, revokeCode } from '../controllers/qr.ts';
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

qrRoutes.post('/create', throttle(20), createCode);
qrRoutes.post('/status', throttle(180), statusCode);
qrRoutes.post('/open', throttle(90), openCode);
qrRoutes.post('/revoke', throttle(20), revokeCode);
