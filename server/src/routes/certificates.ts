import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAccount } from '../middleware/auth.ts';
import { sharedLimit } from '../middleware/shared-limit.ts';
import {
  verifyCertificate,
  listBatches,
  issueBatch,
  revokeBatch
} from '../controllers/certificates.ts';
export const certificates = Router();

certificates.get('/verify/:token', verifyCertificate);

certificates.use(requireAccount);
certificates.get('/mine', listBatches);
certificates.post(
  '/issue',
  rateLimit({
    ...sharedLimit('certificate-issue'),
    limit: 10,
    windowMs: 60000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Try again in a minute.' }
  }),
  issueBatch
);
certificates.post('/revoke', revokeBatch);
