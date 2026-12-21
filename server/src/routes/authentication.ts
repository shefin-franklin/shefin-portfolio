import { sharedLimit } from '../middleware/shared-limit.ts';
import { enterDemo } from '../controllers/demo.ts';
import { resolveApplication } from '../middleware/application.ts';
import { rateLimit } from 'express-rate-limit';
import { authRoutes, callbacks } from './auth.ts';
import { Router } from 'express';

export const authentication = Router();
authentication.use(
  ['/api/auth', '/api/apps/:appId/auth'],
  rateLimit({
    message: { error: 'Too many requests. Please try again later.' },
    windowMs: 60000,
    limit: 120,
    skip: (req) => req.method === 'GET'
  })
);
authentication.post(
  '/api/auth/demo',
  rateLimit({
    message: { error: 'Too many requests. Please try again later.' },
    windowMs: 900000,
    ...sharedLimit('demo'),
    limit: 12
  }),
  enterDemo
);
authentication.use('/api/auth', callbacks, authRoutes);
authentication.use('/api/apps/:appId/auth', resolveApplication, authRoutes);
authentication.get('/api/apps/:appId', resolveApplication, (req, res) => res.json(req.application));
