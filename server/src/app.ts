import { answerQuestion, supportStatus } from './controllers/support.ts';
import { sharedLimit } from './middleware/shared-limit.ts';
import { announceChanges, watchScreens } from './services/live.ts';
import { audit } from './services/activity.ts';
import { track, contact, readScreens } from './controllers/site-tools.ts';
import { enterDemo } from './controllers/demo.ts';
import { resolveApplication } from './controllers/applications.ts';
import { publishedPortfolio, watchPortfolio } from './controllers/public-portfolio.ts';
import express from 'express';
import { handleError, requestContext } from './middleware/errors.ts';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { shortLinks } from './routes/short-links.ts';
import { qrRoutes } from './routes/qr.ts';
import { publicTextImage } from './controllers/qr-api.ts';
import { qrApi } from './routes/qr-api.ts';
import { authRoutes, callbacks } from './routes/auth.ts';
import { dashboard } from './routes/dashboard.ts';
import { origin } from './config/env.ts';
import { ping } from './config/database.ts';
import { observeFailures } from './middleware/incidents.ts';
import { trafficLimit } from './middleware/limits.ts';
export const app = express();
app.disable('x-powered-by');
if (process.env.RENDER === 'true') app.set('trust proxy', 1);
app.use(requestContext, observeFailures);
// Reject bursts before parsing bodies or resolving sessions. Keep deployment
// probes independent of API traffic and allow extra room for shared proxies.
app.use('/api', trafficLimit(900));
app.use(audit, announceChanges);
// Share the public quota across all spellings. Only simple GET images skip
// authentication, and no cookies or integration credentials are needed.
app.get(
  ['/api/qr', '/api/v1/qr', '/api/v1/qr/images'],
  (_req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    next();
  },
  trafficLimit(30),
  publicTextImage
);
app.use('/api/v1/qr', qrApi);
app.get(['/health', '/api/health'], async (_req, res) => {
  try {
    await ping();
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});
app.use(
  (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    if (req.get('sec-fetch-site') === 'cross-site')
      return res.status(403).json({ error: 'Cross-site requests are not allowed.' });
    if (req.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
      return res
        .status(415)
        .json({ error: 'Send the request as application/json.', code: 'UNSUPPORTED_MEDIA_TYPE' });
    if (origin && req.get('origin') !== origin)
      return res.status(403).json({
        error: 'Please open the main site and try again.'
      });
    next();
  },
  cookieParser(),
  express.json({ limit: '1mb', inflate: false })
);

app.use(
  ['/api/auth', '/api/apps/:appId/auth'],
  rateLimit({
    message: { error: 'Too many requests. Please try again later.' },
    windowMs: 60000,
    limit: 120,
    skip: (req) => req.method === 'GET'
  })
);
app.post(
  '/api/auth/demo',
  rateLimit({
    message: { error: 'Too many requests. Please try again later.' },
    windowMs: 900000,
    ...sharedLimit('demo'),
    limit: 12
  }),
  enterDemo
);
app.use('/api/short-links', shortLinks);
app.use('/api/qr', qrRoutes);
app.use('/api/auth', callbacks, authRoutes);
app.use('/api/apps/:appId/auth', resolveApplication, authRoutes);
app.get('/api/apps/:appId', resolveApplication, (req, res) => res.json(req.application));
app.get('/api/support', supportStatus);
app.post(
  '/api/support',
  rateLimit({
    ...sharedLimit('support-ai'),
    windowMs: 60000,
    limit: 8,
    legacyHeaders: false,
    standardHeaders: 'draft-8',
    message: { error: 'Please wait a minute before asking AI again.' }
  }),
  answerQuestion
);
app.get('/api/portfolio/updates', watchPortfolio);
app.get('/api/portfolio', publishedPortfolio);
app.get('/api/screens/updates', watchScreens);
app.get('/api/screens', readScreens);
app.post(
  '/api/contact',
  rateLimit({
    windowMs: 900000,
    ...sharedLimit('contact'),
    limit: 5,
    message: { error: 'Please wait before sending another enquiry.' }
  }),
  contact
);
app.post('/api/visit', trafficLimit(90), track);
app.use('/api', dashboard);
app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found.', code: 'NOT_FOUND' }));
app.use(handleError);
