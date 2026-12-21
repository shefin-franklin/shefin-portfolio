import { Router, json } from 'express';
import { rateLimit } from 'express-rate-limit';
import { origin } from '../config/env.ts';
import {
  createManaged,
  deleteManaged,
  directImage,
  editManaged,
  listManaged,
  readManaged
} from '../controllers/qr-api.ts';
import { requireQrKey } from '../controllers/qr-keys.ts';
import { sharedLimit } from '../middleware/shared-limit.ts';
import { qrSpec } from '../schemas/qr-openapi.ts';

// The integration router is isolated from browser cookie authentication.
// Server clients may omit Origin. Never relax the site's session CSRF checks.
export const qrApi = Router();
qrApi.use((_req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  next();
});
qrApi.get('/openapi.json', (_req, res) => res.json(qrSpec));
qrApi.use((req, res, next) => {
  if (
    req.get('sec-fetch-site') === 'cross-site' ||
    (origin && req.get('origin') && req.get('origin') !== origin)
  )
    return res
      .status(403)
      .json({ code: 'INVALID_ORIGIN', error: 'Cross-site requests are not allowed.' });
  if (['POST', 'PATCH'].includes(req.method) && !req.is('application/json'))
    return res
      .status(415)
      .json({ code: 'UNSUPPORTED_MEDIA_TYPE', error: 'Send the request as application/json.' });
  next();
});
const quota = (name: string, limit: number) =>
  rateLimit({
    ...sharedLimit('qr-api-' + name),
    windowMs: 60000,
    limit,
    keyGenerator: (_req, res) => res.locals.qrOwner,
    standardHeaders: true,
    legacyHeaders: false,
    message: { code: 'RATE_LIMITED', error: 'Quota reached. Wait before retrying.' }
  });
qrApi.use(requireQrKey, quota('requests', 120), json({ inflate: false, limit: '160kb' }));
qrApi.post('/images', quota('images', 30), directImage);
// All routes below this point require full library access.
qrApi.use((_req, res, next) => {
  if (res.locals.qrScope !== 'manage')
    return res.status(403).json({ code: 'SCOPE_REQUIRED', error: 'A manage key is required.' });
  next();
});
qrApi.route('/codes').get(listManaged).post(quota('create', 20), createManaged);
qrApi.route('/codes/:id').get(readManaged).patch(editManaged).delete(deleteManaged);
qrApi.use((_req, res) => res.status(404).json({ code: 'NOT_FOUND', error: 'Endpoint not found.' }));
