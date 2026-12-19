import { watchRegistration, watchIdentity } from '../services/live.ts';
import { Router } from 'express';
import { me, profile } from '../controllers/profile.ts';
import { devices, configureFactor } from '../services/security.ts';
import * as auth from '../controllers/auth.ts';
import { throttle, sendLimit, signupLimit } from '../middleware/limits.ts';
import { sessionCookie } from '../services/identity.ts';
import { toolSession } from '../services/tool-session.ts';
import { requireAccount } from '../middleware/auth.ts';
export const authRoutes = Router();
authRoutes.get(
  '/tool-session',
  (req, res, next) => {
    if (req.application || !req.cookies[sessionCookie()]) return res.json(null);
    return requireAccount(req, res, next);
  },
  toolSession
);
authRoutes.get('/registration/updates', watchRegistration);
authRoutes.get('/me/updates', requireAccount, watchIdentity);
authRoutes.get('/registration', auth.registration);
authRoutes.post('/request-code', sendLimit, auth.registrationOpen, auth.requestCode);
authRoutes.post('/signup', signupLimit, auth.registrationOpen, auth.signup);
authRoutes.post('/login', throttle, auth.login);
authRoutes.post('/forgot', throttle, auth.forgot);
authRoutes.post('/reset', throttle, auth.reset);
authRoutes.post('/logout', auth.logout);
authRoutes.get('/me', requireAccount, me);
authRoutes.post('/password', requireAccount, throttle, auth.changePassword);
authRoutes.patch('/me', requireAccount, profile);
authRoutes.get('/devices', requireAccount, devices);
authRoutes.delete('/devices/:id', requireAccount, devices);
authRoutes.post('/factor', requireAccount, throttle, configureFactor);
