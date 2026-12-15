import { rateLimit } from 'express-rate-limit';
import { digest } from '../utils/crypto.ts';
// Limit expensive password operations separately from session reads.
function emailLimit(limit: number) {
  return rateLimit({
    windowMs: 15 * 60000,
    limit,
    keyGenerator: (req) => {
      const key = req.account?.owner || req.body?.email || req.body?.code;
      // Body validation runs after rate limiting. Never coerce an arbitrary JSON object.
      return digest(typeof key === 'string' ? key.trim().toLowerCase() : '');
    },
    message: { error: 'Too many attempts. Try again in 15 minutes.' }
  });
}
export const throttle = emailLimit(12);
export const sendLimit = emailLimit(6);
export const signupLimit = emailLimit(12);

export const adminLimit = rateLimit({
  windowMs: 60000,
  limit: 30,
  keyGenerator: (req) => req.account.owner,
  message: { error: 'Too many actions. Wait a minute and try again.' }
});
