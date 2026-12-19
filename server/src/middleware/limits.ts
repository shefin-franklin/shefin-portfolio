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
function emailLimit(limit: number) {
  return rateLimit({
    windowMs: 15 * 60000,
    limit,
    keyGenerator: (req) => {
      const key =
        req.account?.owner || (req.route.path === '/reset' ? req.body?.code : req.body?.email);
      // Body validation runs after rate limiting. Never coerce an arbitrary JSON object.
      return digest(typeof key === 'string' ? key.trim().toLowerCase() : '');
    },
    message: { error: 'Too many attempts. Try again in 15 minutes.' }
  });
}
export const throttle = emailLimit(12);
// Recovery requests must not exhaust the password sign-in quota.
export const recoveryLimit = emailLimit(5);
export const resetLimit = emailLimit(10);
export const sendLimit = emailLimit(6);
export const signupLimit = emailLimit(12);

export const adminLimit = rateLimit({
  windowMs: 60000,
  limit: 30,
  keyGenerator: (req) => req.account.owner,
  message: { error: 'Too many actions. Wait a minute and try again.' }
});
