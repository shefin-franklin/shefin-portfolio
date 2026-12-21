import type { RequestHandler } from 'express';
import { z } from 'zod';
import { activity } from '../models/activity.ts';
import { inbox, retained, receipts } from '../models/site-tools.ts';

function describe(event: string, status: number) {
  if (status >= 500) return 'Service failure · ' + status;
  if (status >= 400) return 'Update failed · ' + status;
  if (event.endsWith('submitted')) return 'Earlier submission';
  if (event.includes('/admin/reviews')) {
    if (event.endsWith('approve')) return 'Submission applied';
    if (event.endsWith('return')) return 'Changes requested';
    if (event.endsWith('withdraw')) return 'Submission discarded';
  }
  if (event.includes('/portfolio/christmas')) return 'Christmas decorations updated';
  if (event.includes('/maintenance') || event.includes('/schedule'))
    return 'Maintenance settings updated';
  if (event.includes('/history/')) return 'Portfolio restored';
  if (event.includes('/admin/portfolio')) return 'Portfolio changes saved';
  return event;
}

export const readNotices: RequestHandler = async (req, res) => {
  const { ids } = z
    .object({
      ids: z
        .array(z.string().regex(/^[a-f0-9]{24}$/))
        .min(1)
        .max(50)
    })
    .parse(req.body);
  await receipts.updateOne(
    { _id: req.account.owner },
    [
      {
        $set: {
          ids: {
            $slice: [
              { $concatArrays: [{ $setDifference: [{ $ifNull: ['$ids', []] }, ids] }, ids] },
              -200
            ]
          }
        }
      }
    ],
    { upsert: true }
  );
  res.json({ ok: true });
};
export const notices: RequestHandler = async (req, res) => {
  const [rows, letters, receipt] = await Promise.all([
    activity
      .find({
        app: 'portfolio',
        ...retained(),
        $or: [
          { event: /reviews|portfolio|Published|Maintenance|tools\/(schedule|history)/ },
          { status: { $gte: 500 } }
        ]
      })
      .sort({ at: -1 })
      .limit(50)
      .toArray(),
    inbox
      .find({ ...retained(), status: { $ne: 'Archived' } }, { projection: { name: 1, at: 1 } })
      .sort({ at: -1 })
      .limit(50)
      .toArray(),
    receipts.findOne({ _id: req.account.owner })
  ]);
  const read = new Set(receipt?.ids);
  const changes = rows.map(({ _id, event, status, at, actor }) => ({
    id: _id.toHexString(),
    at,
    status,
    event: describe(event, status),
    actor,
    destination:
      status < 400 && (event.includes('/reviews') || event.endsWith('submitted'))
        ? 'reviews'
        : 'activity'
  }));
  const messages = letters.map(({ _id, name, at }) => ({
    id: _id.toHexString(),
    at,
    status: 200,
    event: 'New enquiry',
    actor: name,
    destination: 'inbox'
  }));
  res.json(
    [...changes, ...messages]
      .toSorted((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, 50)
      .map((item) => ({ ...item, read: read.has(item.id) }))
  );
};
