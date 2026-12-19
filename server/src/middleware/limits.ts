import { sharedLimit } from '../middleware/shared-limit.ts';
import { rateLimit } from 'express-rate-limit';
import { digest } from '../utils/crypto.ts';
export function trafficLimit(limit: number) {
  return rateLimit({
    windowMs: 60000,
    limit,
    legacyHeaders: false,
    standardHeaders: 'draft-8',
    message: { code: 'RATE_LIMITED', error: 'Too many requests. Try again in a minute.' }
  });
}

// Limit expensive password operations separately from session reads.
function emailLimit(scope: string, limit: number) {
  return rateLimit({
    ...sharedLimit(scope),
    windowMs: 15 * 60000,
    limit,
    keyGenerator: (req) => {
      const key =
        req.account?.owner || (req.route.path === '/reset' ? req.body?.code : req.body?.email);
      // Body validation runs after rate limiting. Never coerce an arbitrary JSON object.
      // A user can have separate accounts with the same email in several apps.
      // Keep the coarse IP limit shared and scope account attempts to the app.
      return digest(
        JSON.stringify([
          req.application?.id ?? 'portfolio',
          typeof key === 'string' ? key.trim().toLowerCase() : ''
        ])
      );
    },
    message: { error: 'Too many attempts. Try again in 15 minutes.' }
  });
}
export const throttle = emailLimit('throttle', 12);
// Recovery requests must not exhaust the password sign-in quota.
export const recoveryLimit = emailLimit('recoveryLimit', 5);
export const resetLimit = emailLimit('resetLimit', 10);
export const sendLimit = emailLimit('sendLimit', 6);
export const signupLimit = emailLimit('signupLimit', 12);

export const adminLimit = rateLimit({
  ...sharedLimit('admin'),
  windowMs: 60000,
  limit: 30,
  keyGenerator: (req) => req.account.owner,
  message: { error: 'Too many actions. Wait a minute and try again.' }
});
