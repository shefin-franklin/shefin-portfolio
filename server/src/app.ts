import { serveCover } from './controllers/covers.ts';
import { enterDemo } from './controllers/demo.ts';
import { resolveApplication } from './controllers/applications.ts';
import { publishedPortfolio, watchPortfolio } from './controllers/portfolio.ts';
import express from 'express';
import { z } from 'zod';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { authRoutes } from './routes/auth.ts';
import { dashboard } from './routes/dashboard.ts';
import { origin } from './config/env.ts';
import { ping } from './config/database.ts';
export const app = express();
app.disable('x-powered-by');
if (process.env.RENDER === 'true') app.set('trust proxy', 1);
app.get('/health', async (_req, res) => {
  try {
    await ping();
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});
app.use(
  (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    if (
      req.method !== 'GET' &&
      (req.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' ||
        req.get('sec-fetch-site') === 'cross-site')
    )
      return res.sendStatus(403);
    if (req.method !== 'GET' && origin && req.get('origin') !== origin)
      return res.status(403).json({
        error:
          'This site address is not authorized. Open the main site or ask the administrator to check APP_ORIGIN.'
      });
    next();
  },
  cookieParser(),
  express.json({ limit: '1mb' })
);

app.use(
  ['/api/auth', '/api/apps/:appId/auth'],
  rateLimit({ windowMs: 60000, limit: 120, skip: (req) => req.method === 'GET' })
);
app.post('/api/auth/demo', rateLimit({ windowMs: 900000, limit: 12 }), enterDemo);
app.use('/api/auth', authRoutes);
app.use('/api/apps/:appId/auth', resolveApplication, authRoutes);
app.get('/api/apps/:appId', resolveApplication, (req, res) => res.json(req.application));
app.get('/api/portfolio/updates', watchPortfolio);
app.get('/api/covers/:id', serveCover);
app.get('/api/portfolio', publishedPortfolio);
app.use('/api', dashboard);
const handleError: express.ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof z.ZodError || err.status === 400)
    return res.status(400).json({ error: 'Check the submitted fields.' });
  console.error('API failure', err.name, err.code);
  res.status(err.status === 413 ? 413 : 500).json({ error: 'Request failed.' });
};
app.use(handleError);
