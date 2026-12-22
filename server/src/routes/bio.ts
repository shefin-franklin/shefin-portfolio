import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAccount } from '../middleware/auth.ts';
import { sharedLimit } from '../middleware/shared-limit.ts';
import { trafficLimit } from '../middleware/limits.ts';
import { username, myBio, saveBio, readBio, countBio, reportBio } from '../controllers/bio.ts';
import { watchBio } from '../controllers/live.ts';

export const bioRoutes = Router();
bioRoutes.use((_req, res, next) => {
  res.set({ 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' });
  next();
});
const limit = (scope: string, limit: number) =>
  rateLimit({
    ...sharedLimit(scope),
    windowMs: 60000,
    limit,
    legacyHeaders: false,
    standardHeaders: true,
    message: { error: 'Too many requests. Please try again in a minute.' }
  });
bioRoutes.get('/username', requireAccount, limit('bio-username', 90), username);
bioRoutes.get('/me', requireAccount, trafficLimit(90), myBio);
bioRoutes.put('/me', requireAccount, limit('bio-save', 30), saveBio);
bioRoutes.get('/page/:handle', readBio);
bioRoutes.get('/page/:handle/updates', trafficLimit(90), watchBio);
bioRoutes.post('/page/:handle/events', limit('bio-events', 90), countBio);
bioRoutes.post('/page/:handle/report', limit('bio-reports', 5), reportBio);
