import { inTime, hasClicks } from './tool-library.ts';
import { db } from '../lib/mongo.ts';

// Restrict by the session owner before grouping. Never return destinations,
// encrypted payloads, proofs or other private fields to the overview.
export async function summary(creator: string, qr: boolean) {
  const available = qr
    ? { $or: [{ $eq: ['$remaining', null] }, { $gt: ['$remaining', 0] }] }
    : hasClicks;
  const liveState = { $cond: ['$paused', 'Paused', 'Active'] };
  const usageState = { $cond: [available, liveState, qr ? 'Expired' : 'Limit reached'] };
  const [result] = await db
    .collection(qr ? 'qr_codes' : 'short_links')
    .aggregate(
      [
        { $match: { creator } },
        { $sort: { created: -1, _id: -1 } },
        {
          $project: {
            _id: 0,
            label: qr
              ? { $ifNull: ['$label', 'QR code'] }
              : { $cond: [{ $gt: ['$label', ''] }, '$label', '$_id'] },
            expires: 1,
            count: { $ifNull: [qr ? '$opens' : '$clicks', 0] },
            state: { $cond: [inTime, usageState, 'Expired'] }
          }
        },
        ...(qr ? [{ $match: { state: { $ne: 'Expired' } } }] : []),
        {
          $facet: {
            recent: [{ $limit: 3 }, { $unset: 'expires' }],
            totals: [
              {
                $group: {
                  _id: null,
                  count: { $sum: '$count' },
                  // Expiry doesn't produce a live event. Include older items outside
                  // the three visible rows and use database time to avoid clock skew.
                  refreshAfterMs: {
                    $min: {
                      $cond: [
                        { $eq: ['$state', 'Expired'] },
                        null,
                        { $subtract: ['$expires', '$$NOW'] }
                      ]
                    }
                  },
                  active: { $sum: { $cond: [{ $eq: ['$state', 'Active'] }, 1, 0] } }
                }
              },
              { $project: { _id: 0 } }
            ]
          }
        }
      ],
      { timeoutMS: 3500 }
    )
    .toArray();
  return { active: 0, count: 0, refreshAfterMs: null, ...result.totals[0], recent: result.recent };
}
