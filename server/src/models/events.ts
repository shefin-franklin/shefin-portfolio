import { randomUUID } from 'node:crypto';
import { db } from '../lib/mongo.ts';
import { accounts } from './account.ts';
import {
  type Role,
  type Team,
  type Phase,
  type Details,
  type Summary,
  type Ticket,
  freeSeat,
  admissions,
  reserved,
  closeTime
} from '../shared/events.ts';

export type Guest = Ticket & {
  user: string;
  key: string;
  link?: string;
  creating?: number;
  lastSync?: number;
  notice?: string;
  reminded?: boolean;
  mailAttempts?: number;
  retry?: number;
};
export type EventRecord = {
  _id: string;
  owner: string;
  details: Details;
  phase: Phase;
  version: number;
  revision: number;
  team: (Team & { user: string })[];
  guests: Guest[];
  created: number;
};
export const events = db.collection<EventRecord>('events');
export class EventError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}
export function requireThat(
  condition: unknown,
  message: string,
  status?: number
): asserts condition {
  if (!condition) throw new EventError(message, status);
}
export function role(e: EventRecord, user: string): Role | undefined {
  return e.owner === user ? 'owner' : e.team.find((t) => t.user === user)?.role;
}
export function summary(e: EventRecord, user?: string): Summary {
  let confirmed = 0,
    pending = 0,
    waiting = 0,
    checked = 0;
  for (const g of e.guests) {
    if (g.status === 'confirmed') confirmed += admissions(g);
    else if (g.status === 'waiting') waiting++;
    else pending += admissions(g);
    if (g.checked) checked += admissions(g);
  }
  return {
    id: e['_id'],
    details: e.details,
    phase: e.phase,
    version: e.version,
    confirmed,
    pending,
    waiting,
    checked,
    ...(user ? { role: role(e, user), status: e.guests.find((g) => g.user === user)?.status } : {})
  };
}
export function ticket(g: Guest, e: EventRecord, own = false): Ticket {
  return {
    name: g.name,
    email: g.email,
    registered: g.registered,
    answers: g.answers,
    status: g.status,
    places: g.places,
    checked: g.checked,
    certificate: g.certificate,
    certificateDate: g.certificateDate,
    review: g.review,
    until: g.until,
    paymentId: g.paymentId,
    ...(own
      ? {
          code: g.code,
          payUrl: g.payUrl,
          position:
            g.status === 'waiting'
              ? e.guests.filter((v) => v.status === 'waiting').indexOf(g) + 1
              : undefined
        }
      : {})
  };
}
export function notify(g: Guest, message: string) {
  g.notice = message;
  g.mailAttempts = 0;
  g.retry = 0;
}
export function confirm(g: Guest) {
  g.status = 'confirmed';
  g.code = randomUUID();
  delete g.until;
  delete g.payUrl;
  notify(g, 'Your registration is confirmed. Sign in to open your entry pass.');
}
export function admit(g: Guest, e: EventRecord, now: number) {
  if (e.details.numbered && !g.places) {
    const seat = freeSeat(e.details.capacity, new Set(e.guests.flatMap((row) => row.places ?? [])));
    requireThat(seat, 'No seats left.');
    g.places = [seat];
  }
  if (!e.details.price) {
    confirm(g);
    return;
  }
  g.status = 'payment';
  g.until = now + 30 * 60000;
  notify(g, 'Your booking is reserved for 30 minutes. Open the event to complete payment.');
}
export function promote(e: EventRecord, now = Date.now()) {
  if (e.phase !== 'open' || now >= closeTime(e.details)) return;
  let available = e.details.capacity - reserved(e.guests);
  for (const g of e.guests) {
    if (available <= 0) break;
    if (g.status === 'waiting') {
      admit(g, e, now);
      available--;
    }
  }
}
export async function activeOwner(owner: string) {
  return accounts.findOne(
    {
      owner,
      appId: { $exists: false },
      suspended: { $ne: true },
      emailVerifiedAt: { $exists: true }
    },
    { projection: { _id: 1, email: 1 } }
  );
}
export async function loadEvent(id: string) {
  const e = await events.findOne({ _id: id });
  requireThat(e && (await activeOwner(e.owner)), 'Event unavailable.', 404);
  return e;
}
// One bounded event document keeps admissions, ticket scans and promotions atomic
// on standalone MongoDB. Only pure mutations are retried after a concurrent write.
export async function change<T>(id: string, mutate: (e: EventRecord) => T) {
  for (let i = 0; i < 12; i++) {
    const e = await loadEvent(id);
    const revision = e.revision;
    const result = mutate(e);
    e.revision++;
    if ((await events.replaceOne({ _id: id, revision }, e)).matchedCount) return result;
  }
  throw new EventError('Event is busy. Please try again.');
}
export async function removeEvents(owner: string) {
  await events.deleteMany({ owner });
  const involved = events.find(
    { $or: [{ 'team.user': owner }, { 'guests.user': owner }] },
    { projection: { _id: 1 } }
  );
  for await (const row of involved) {
    await events.updateOne(
      { _id: row['_id'] },
      { $pull: { team: { user: owner }, guests: { user: owner } }, $inc: { revision: 1 } }
    );
  }
}
