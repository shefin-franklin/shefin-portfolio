import { sharedLimit } from '../middleware/shared-limit.ts';
import { watchScreens } from '../controllers/live.ts';
import { track } from '../controllers/analytics.ts';
import { contact } from '../controllers/inbox.ts';
import { readScreens } from '../controllers/screens.ts';
import { publishedPortfolio, watchPortfolio } from '../controllers/public-portfolio.ts';
import { rateLimit } from 'express-rate-limit';
import { trafficLimit } from '../middleware/limits.ts';
import { Router } from 'express';

export const publicRoutes = Router();
publicRoutes.get('/api/portfolio/updates', watchPortfolio);
publicRoutes.get('/api/portfolio', publishedPortfolio);
publicRoutes.get('/api/screens/updates', watchScreens);
publicRoutes.get('/api/screens', readScreens);
publicRoutes.post(
  '/api/contact',
  rateLimit({
    windowMs: 900000,
    ...sharedLimit('contact'),
    limit: 5,
    message: { error: 'Please wait before sending another enquiry.' }
  }),
  contact
);
publicRoutes.post('/api/visit', trafficLimit(90), track);
