import type { RequestHandler } from 'express';
import { origin } from '../config/env.ts';

// Apply before parsing cookies and JSON. The versioned QR API has separate authentication.
export const browserRequests: RequestHandler = (req, res, next) => {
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
};
