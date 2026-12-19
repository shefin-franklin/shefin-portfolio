import type { Store } from 'express-rate-limit';
import { db } from '../config/database.ts';
import { production } from '../config/env.ts';
import { digest } from '../utils/crypto.ts';

const counters = db.collection<{ _id: string; hits: number; expires: Date }>('rate_limits');

// MongoDB's clock starts a new window even when the TTL sweep hasn't run.
// One atomic operation per protected action, with no raw IP or email stored.
export function mongoStore(prefix: string): Store {
  let windowMs = 60000;
  const id = (key: string) => prefix + ':' + digest(key);
  return {
    prefix,
    init(options) {
      windowMs = options.windowMs;
    },
    async increment(key) {
      const expired = { $lte: [{ $ifNull: ['$expires', new Date(0)] }, '$$NOW'] };
      const value = await counters.findOneAndUpdate(
        { _id: id(key) },
        [
          {
            $set: {
              hits: { $cond: [expired, 1, { $add: ['$hits', 1] }] },
              expires: { $cond: [expired, { $add: ['$$NOW', windowMs] }, '$expires'] }
            }
          }
        ],
        { upsert: true, returnDocument: 'after', timeoutMS: 2500 }
      );
      if (!value) throw new Error('Quota unavailable');
      return { totalHits: value.hits, resetTime: value.expires };
    },
    async decrement(key) {
      await counters.updateOne({ _id: id(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
    },
    async resetKey(key) {
      await counters.deleteOne({ _id: id(key) });
    }
  };
}

export function sharedLimit(scope: string) {
  return production || process.env.SHARED_RATE_LIMITS === 'true'
    ? { store: mongoStore(scope) }
    : {};
}
