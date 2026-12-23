import { Router } from 'express';
import { viewResume, mine, publishResume, revoke } from '../controllers/resumes.ts';
import { requireAccount } from '../middleware/auth.ts';
import { trafficLimit } from '../middleware/limits.ts';
export const resumes = Router();
resumes.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  next();
});

resumes.get('/view/:id', viewResume);
resumes.use(requireAccount);
resumes.get('/mine', mine);
resumes.put('/mine', trafficLimit(20), publishResume);
resumes.delete('/mine', revoke);
