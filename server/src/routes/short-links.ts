import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAccount } from '../middleware/auth.ts';
import {
  createLink,
  listLinks,
  updateLink,
  available,
  removeGuest,
  resolveLink
} from '../controllers/short-links.ts';
const throttle = (limit: number) =>
  rateLimit({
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
shortLinks.post('/guest', throttle(8), createLink);
shortLinks.post('/remove-guest', throttle(20), removeGuest);
shortLinks.post('/create', requireAccount, throttle(30), createLink);
shortLinks.get('/available', requireAccount, throttle(90), available);
shortLinks.post('/mine', requireAccount, throttle(90), listLinks);
shortLinks.post('/update', requireAccount, throttle(60), updateLink);
shortLinks.get('/preview/:slug', throttle(180), resolveLink(false));
shortLinks.get('/go/:slug', throttle(180), resolveLink(true));
