import type { RequestHandler } from 'express';
import { db } from '../config/database.ts';
import { member } from '../services/tool-session.ts';

// Restrict by the session owner before grouping. Never return destinations,
// encrypted payloads, proofs or other private fields to the overview.
async function summary(creator: string, qr: boolean) {
  const available = qr
    ? { $or: [{ $eq: ['$remaining', null] }, { $gt: ['$remaining', 0] }] }
    : { $or: [{ $eq: ['$limit', null] }, { $lt: ['$clicks', '$limit'] }] };
  const [result] = await db
    .collection(qr ? 'qr_codes' : 'short_links')
    .aggregate(
      [
        { $match: { creator } },
        { $sort: { created: -1, _id: -1 } },
        {
          $project: {
            _id: 0,
            label: qr ? { $ifNull: ['$label', 'QR code'] } : '$_id',
            expires: 1,
            count: { $ifNull: [qr ? '$opens' : '$clicks', 0] },
            state: {
              $cond: [
                {
                  $and: [
                    available,
                    { $or: [{ $eq: ['$expires', null] }, { $gt: ['$expires', '$$NOW'] }] }
                  ]
                },
                { $cond: ['$paused', 'Paused', 'Active'] },
                'Expired'
              ]
            }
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

export const workspace: RequestHandler = async (req, res) => {
  if (req.application) return res.sendStatus(404);
  if (req.body?.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Refresh to continue.' });
  const [links, qr] = await Promise.all([
    summary(req.account.owner, false),
    summary(req.account.owner, true)
  ]);
  res.json({ links, qr });
};
