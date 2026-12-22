import { sharedLimit } from '../middleware/shared-limit.ts';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAccount } from '../middleware/auth.ts';
import {
  createLink,
  listLinks,
  renameLink,
  updateLink,
  available,
  removeGuest,
  resolveLink
} from '../controllers/short-links.ts';
const throttle = (limit: number, scope?: string) =>
  rateLimit({
    ...(scope && sharedLimit(scope)),
    windowMs: 60000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Try again in a minute.' }
  });
export const shortLinks = Router();
shortLinks.use((_req, res, next) => {
  res.set({ 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store' });
  next();
});
shortLinks.post('/guest', throttle(8, 'guest-create'), createLink);
shortLinks.post('/remove-guest', throttle(20), removeGuest);
shortLinks.post('/create', requireAccount, throttle(30, 'link-create'), createLink);
shortLinks.get('/available', requireAccount, throttle(90), available);
shortLinks.post('/mine', requireAccount, throttle(90), listLinks);
shortLinks.post('/label', requireAccount, throttle(40, 'link-label'), renameLink);
shortLinks.post('/update', requireAccount, throttle(60, 'link-update'), updateLink);
shortLinks.get('/preview/:slug', throttle(180), resolveLink(false));
shortLinks.get('/go/:slug', throttle(180), resolveLink(true));
