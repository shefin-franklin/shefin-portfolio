import { mailtrapConfig, sendAccountMail } from './mailtrap.ts';
import {
  change,
  events,
  notify,
  promote,
  activeOwner,
  type EventRecord
} from '../models/events.ts';
import { eventRoot, closeTime } from '../shared/events.ts';
import { reconcile } from './event-payments.ts';

export const emailEnabled = () => !!mailtrapConfig(process.env);
function reminder(e: EventRecord, now: number) {
  const left = Date.parse(e.details.start) - now;
  return left > 0 && left <= 86400000 && e.phase !== 'cancelled';
}
function due(e: EventRecord, now: number) {
  if (e.phase === 'cancelled') return false;
  return (
    e.guests.some(
      (g) =>
        (g.status === 'payment' && !g.link && g.until! <= now) ||
        (g.status === 'confirmed' && !g.checked && !g.reminded && !g.notice && reminder(e, now))
    ) ||
    (e.phase === 'open' &&
      now < closeTime(e.details) &&
      e.guests.some((g) => g.status === 'waiting') &&
      e.guests.filter((g) => g.status !== 'waiting').length < e.details.capacity)
  );
}
export async function runEventJobs() {
  const mail = mailtrapConfig(process.env);
  const now = Date.now();
  const cursor = events.find({
    $or: [
      { 'guests.status': 'payment', phase: { $ne: 'cancelled' } },
      {
        phase: 'open',
        'guests.status': 'waiting',
        'details.deadline': { $gt: new Date(now).toISOString() }
      },
      ...(mail
        ? [
            {
              guests: {
                $elemMatch: {
                  notice: { $exists: true },
                  mailAttempts: { $lt: 3 },
                  retry: { $lte: now }
                }
              }
            }
          ]
        : []),
      {
        'details.start': {
          $gt: new Date(now).toISOString(),
          $lte: new Date(now + 86400000).toISOString()
        },
        'guests.status': 'confirmed'
      }
    ]
  });
  for await (const event of cursor) {
    const id = event['_id'];
    if (!(await activeOwner(event.owner))) continue;
    for (const guest of event.guests.filter(
      (g) => g.status === 'payment' && g.link && (g.lastSync ?? 0) < now - 45000
    )) {
      await reconcile(id, guest.user).catch(() => console.warn('Event payment check deferred.'));
    }
    if (due(event, now))
      await change(id, (e) => {
        if (e.phase === 'cancelled') return;
        e.guests = e.guests.filter((g) => g.status !== 'payment' || g.link || g.until! > now);
        promote(e, now);
        for (const g of e.guests) {
          if (
            g.status === 'confirmed' &&
            !g.checked &&
            !g.reminded &&
            !g.notice &&
            reminder(e, now)
          ) {
            g.reminded = true;
            notify(g, 'Reminder for your upcoming event. Bring your QR ticket.');
          }
        }
      });
    if (!mail) continue;
    for (const g of event.guests) {
      if (!g.notice || (g.retry ?? 0) > now || (g.mailAttempts ?? 0) >= 3) continue;
      const attempt = (g.mailAttempts ?? 0) + 1;
      // Claim the notice before sending, even when two API replicas share the queue.
      const claim = await events.findOneAndUpdate(
        {
          _id: id,
          guests: {
            $elemMatch: {
              key: g.key,
              notice: g.notice,
              retry: { $lte: now },
              mailAttempts: attempt - 1
            }
          }
        },
        {
          $set: {
            'guests.$.retry': Date.now() + attempt * 120000,
            'guests.$.mailAttempts': attempt
          },
          $inc: { revision: 1 }
        },
        { projection: { details: 1 }, returnDocument: 'after' }
      );
      if (!claim) continue;
      const d = claim.details;
      try {
        await sendAccountMail(
          mail,
          g.email,
          { id: 'events', name: 'EventForge' },
          {
            subject: 'EventForge registration update',
            message: [
              g.notice,
              d.title,
              new Date(d.start).toUTCString(),
              d.venue,
              mail.origin + eventRoot + '/' + id
            ].join('\n\n')
          }
        );
        await events.updateOne(
          {
            _id: id,
            guests: { $elemMatch: { key: g.key, notice: g.notice, mailAttempts: attempt } }
          },
          { $unset: { 'guests.$.notice': 1 }, $inc: { revision: 1 } }
        );
      } catch {
        console.warn('Event email delivery deferred.');
      }
    }
  }
}
