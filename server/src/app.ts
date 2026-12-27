import { formRoutes } from './routes/forms.ts';
import { eventRoutes } from './routes/events.ts';
import { resumes } from './routes/resumes.ts';
import { certificates } from './routes/certificates.ts';
import { authentication } from './routes/authentication.ts';
import { publicRoutes } from './routes/public.ts';
import { browserRequests } from './middleware/browser-requests.ts';
import { announceChanges } from './middleware/announce-changes.ts';
import { audit } from './middleware/audit.ts';
import express from 'express';
import { handleError, requestContext } from './middleware/errors.ts';
import cookieParser from 'cookie-parser';
import { bioRoutes } from './routes/bio.ts';
import { shortLinks } from './routes/short-links.ts';
import { qrRoutes } from './routes/qr.ts';
import { publicTextImage } from './controllers/qr-api.ts';
import { qrApi } from './routes/qr-api.ts';
import { dashboard } from './routes/dashboard.ts';
import { ping } from './lib/mongo.ts';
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
app.use(browserRequests, cookieParser(), express.json({ limit: '1mb', inflate: false }));
app.use(authentication);
app.use('/api/bio', bioRoutes);
app.use('/api/short-links', shortLinks);
app.use('/api/qr', qrRoutes);
app.use('/api/certificates', certificates);
app.use('/api/resumes', resumes);
app.use('/api/events', eventRoutes);
app.use('/api/forms', formRoutes);
app.use(publicRoutes);
app.use('/api', dashboard);
app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found.', code: 'NOT_FOUND' }));
app.use(handleError);
