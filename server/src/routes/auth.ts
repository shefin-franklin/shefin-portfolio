import {
  deleteSelf,
  requireDeletableUser,
  sendDeletionCode
} from '../controllers/account-deletion.ts';
import { updateBookmarks } from '../controllers/bookmarks.ts';
import { toolSession, workspace } from '../controllers/workspace.ts';
import { sharedLimit } from '../middleware/shared-limit.ts';
import { watchRegistration, watchIdentity } from '../controllers/live.ts';
import { rateLimit } from 'express-rate-limit';
import * as oauth from '../controllers/oauth.ts';
import { Router } from 'express';
import { me, profile } from '../controllers/profile.ts';
import { devices, configureFactor } from '../controllers/security.ts';
import * as auth from '../controllers/auth.ts';
import {
  throttle,
  recoveryLimit,
  resetLimit,
  trafficLimit,
  sendLimit,
  signupLimit
} from '../middleware/limits.ts';
import { sessionCookie } from '../services/identity.ts';
import { requireAccount } from '../middleware/auth.ts';
export const authRoutes = Router();
// Rate-limit each stage separately so that completing a sign-in does not
// spend the same quota again for the callback and factor prompt.
const oauthLimit = (scope: string) =>
  rateLimit({
    windowMs: 60000,
    ...sharedLimit(scope),
    limit: 20,
    legacyHeaders: false,
    standardHeaders: true,
    message: { error: 'Try again in a minute.' }
  });
authRoutes.get('/oauth/:provider/start', oauthLimit('oauth-start'), oauth.start);
export const callbacks = Router();
callbacks.get('/oauth/:provider/callback', oauthLimit('oauth-callback'), oauth.callback);
callbacks.get('/oauth/pending', oauthLimit('oauth-pending'), oauth.pending);
callbacks.post('/oauth/finish', oauthLimit('oauth-finish'), oauth.finish);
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
authRoutes.post(
  '/request-code',
  trafficLimit(15),
  sendLimit,
  auth.registrationOpen,
  auth.requestCode
);
authRoutes.post('/signup', signupLimit, auth.registrationOpen, auth.signup);
authRoutes.post('/login', trafficLimit(40), throttle, auth.login);
authRoutes.post('/forgot', trafficLimit(15), recoveryLimit, auth.forgot);
authRoutes.post('/reset', trafficLimit(20), resetLimit, auth.reset);
authRoutes.post('/logout', auth.logout);
authRoutes.patch('/bookmarks', trafficLimit(60), requireAccount, updateBookmarks);
authRoutes.post('/overview', trafficLimit(60), requireAccount, workspace);
authRoutes.get('/me', requireAccount, me);
authRoutes.post('/password', requireAccount, throttle, auth.changePassword);
authRoutes.patch('/me', requireAccount, trafficLimit(30), profile);
authRoutes.post(
  '/me/deletion-code',
  requireAccount,
  sendLimit,
  requireDeletableUser,
  sendDeletionCode
);
authRoutes.delete('/me', requireAccount, throttle, requireDeletableUser, deleteSelf);
authRoutes.get('/devices', requireAccount, devices);
authRoutes.delete('/devices/:id', requireAccount, devices);
authRoutes.post('/oauth/disconnect', requireAccount, throttle, oauth.disconnect);
authRoutes.post('/factor', requireAccount, throttle, configureFactor);
