import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { accounts } from '../models/account.ts';
import {
  activeOwner,
  events,
  loadEvent,
  change,
  summary,
  role,
  ticket,
  admit,
  notify,
  promote,
  requireThat,
  type EventRecord,
  type Guest
} from '../models/events.ts';
import {
  attendanceDate,
  categories,
  detailsSchema,
  issue,
  line,
  availability,
  scanValue,
  seatNames,
  admissions,
  reserved,
  type Details,
  type Workspace
} from '../shared/events.ts';
import { saveArtwork, reviewArtwork } from '../services/artwork.ts';
import { checkout, merchant, reconcile } from '../services/event-payments.ts';
import { emailEnabled } from '../services/event-jobs.ts';

const version = z.number().int().nonnegative();
const command = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('edit'), details: detailsSchema, version }),
  z.strictObject({ op: z.enum(['publish', 'pause', 'cancel', 'delete']), version }),
  z.strictObject({
    op: z.enum(['register', 'updateRegistration']),
    version,
    name: line(90).min(1),
    answers: z.array(line(180)).max(6),
    places: z.array(z.number().int().min(1).max(1000)).min(1).max(6).optional(),
    consent: z.literal(true)
  }),
  z.strictObject({ op: z.enum(['withdraw', 'checkout', 'refresh']) }),
  z.strictObject({
    op: z.literal('team'),
    email: z.email().max(180).toLowerCase(),
    role: z.enum(['organizer', 'volunteer', 'remove']),
    version
  }),
  z.strictObject({ op: z.literal('replacePass'), code: z.uuid() }),
  z.strictObject({ op: z.literal('scan'), code: line(110) }),
  z.strictObject({
    op: z.literal('review'),
    rating: z.number().int().min(1).max(5),
    comment: line(400)
  }),
  z.strictObject({ op: z.literal('revoke'), certificate: z.uuid() })
]);
function validate(d: Details, email: string) {
  const problem = issue(d);
  requireThat(!problem, problem, 400);
  requireThat(
    !d.price || merchant(email),
    'Paid events require a configured merchant account.',
    403
  );
}
function manager(e: EventRecord, user: string) {
  const r = role(e, user);
  requireThat(r === 'owner' || r === 'organizer', 'Organizer access required.', 403);
}
const readable = async (rows: EventRecord[], user?: string) => {
  const owners = await accounts.distinct('owner', {
    owner: { $in: rows.map((r) => r.owner) },
    emailVerifiedAt: { $exists: true },
    suspended: { $ne: true },
    appId: { $exists: false }
  });
  return rows.filter((e) => owners.includes(e.owner)).map((e) => summary(e, user));
};
const compact = {
  'guests.status': 1,
  'guests.places': 1,
  'guests.user': 1,
  'guests.checked': 1,
  owner: 1,
  team: 1,
  details: 1,
  phase: 1,
  version: 1
};
// Match the quantities used by admissions() before sorting or paginating.
function countPlaces(confirmedOnly: boolean) {
  return {
    $sum: {
      $map: {
        input: '$guests',
        as: 'guest',
        in: {
          $cond: [
            confirmedOnly
              ? { $eq: ['$$guest.status', 'confirmed'] }
              : { $ne: ['$$guest.status', 'waiting'] },
            { $size: { $ifNull: ['$$guest.places', [1]] } },
            0
          ]
        }
      }
    }
  };
}
export const discover: RequestHandler = async (req, res) => {
  const page = z.coerce
    .number()
    .int()
    .min(0)
    .max(10000)
    .parse(req.query.page ?? 0);
  const search = line(72).parse(req.query.search ?? '');
  const filter = search
    ? {
        $or: ['details.title', 'details.host', 'details.venue', 'details.category'].map((k) => ({
          [k]: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
        }))
      }
    : {};
  const category = z.enum([...categories, '']).parse(req.query.category ?? '');
  const fee = z.enum(['free', 'paid', '']).parse(req.query.fee ?? '');
  const until = z.union([z.iso.datetime(), z.literal('')]).parse(req.query.until ?? '');
  const from = z.union([z.iso.datetime(), z.literal('')]).parse(req.query.from ?? '');
  const order = z.enum(['price', 'popular', '']).parse(req.query.order ?? '');
  const available = z.enum(['1', '']).parse(req.query.available ?? '');
  const now = new Date().toISOString();
  // Apply visibility before pagination, otherwise suspended hosts can empty a page.
  const rows = await events
    .aggregate<EventRecord>([
      {
        $match: {
          phase: 'open',
          'details.listed': true,
          'details.end': { $gt: now },
          ...(category && { 'details.category': category }),
          ...(fee && { 'details.price': fee === 'free' ? 0 : { $gt: 0 } }),
          ...((until || from) && {
            'details.start': { ...(until && { $lt: until }), ...(from && { $gte: from }) }
          }),
          ...(available && {
            'details.deadline': { $gt: now },
            $expr: { $lt: [countPlaces(false), '$details.capacity'] }
          }),
          ...filter
        }
      },
      ...(order === 'popular' ? [{ $addFields: { bookings: countPlaces(true) } }] : []),
      {
        $sort: {
          ...(order === 'price'
            ? { 'details.price': 1 }
            : order === 'popular'
              ? { bookings: -1 }
              : {}),
          'details.start': 1,
          _id: 1
        }
      },
      { $project: compact },
      {
        $lookup: {
          from: accounts.collectionName,
          localField: 'owner',
          foreignField: 'owner',
          pipeline: [
            {
              $match: {
                emailVerifiedAt: { $exists: true },
                suspended: { $ne: true },
                appId: { $exists: false }
              }
            },
            { $project: { _id: 1 } }
          ],
          as: 'hostAccount'
        }
      },
      { $match: { 'hostAccount.0': { $exists: true } } },
      { $skip: page * 12 },
      { $limit: 13 }
    ])
    .toArray();
  res.json({ events: rows.slice(0, 12).map((e) => summary(e)), more: rows.length > 12 });
};
export const mine: RequestHandler = async (req, res) => {
  const user = req.account.owner;
  const rows = await events
    .find(
      { $or: [{ owner: user }, { 'team.user': user }, { 'guests.user': user }] },
      { projection: compact }
    )
    .sort({ 'details.start': -1 })
    .toArray();
  res.json({
    events: await readable(rows, user),
    canCharge: merchant(req.account.email),
    mail: emailEnabled()
  });
};
export const detail: RequestHandler = async (req, res) => {
  const e = await loadEvent(z.uuid().parse(req.params.id));
  const user = req.account?.owner;
  const r = user ? role(e, user) : undefined;
  requireThat(e.phase !== 'draft' || r, 'Event unavailable.', 404);
  const info = summary(e, user);
  // Include time-dependent availability so unchanged rosters can still cross a deadline.
  const cursor = [
    e.revision,
    availability(info),
    emailEnabled(),
    r === 'owner' && merchant(req.account.email)
  ].join('|');
  const view: Workspace = { ...info, cursor };
  if (req.query.since === cursor) return res.json({ unchanged: true });
  if (user) {
    if (e.details.numbered)
      view.occupied = e.guests.flatMap((row) => row.places ?? []).toSorted((a, b) => a - b);
    view.address = req.account.email;
    const g = e.guests.find((v) => v.user === user);
    if (g) view.ticket = ticket(g, e, true);
    if (r === 'owner' || r === 'organizer') {
      view.roster = e.guests.map((g) => ticket(g, e));
      view.mail = emailEnabled();
      view.mailFailures = e.guests.filter((g) => g.notice && (g.mailAttempts ?? 0) >= 3).length;
      if (r === 'owner') {
        view.canCharge = merchant(req.account.email);
        view.team = e.team.map(({ role, email }) => ({ role, email }));
      }
    }
  }
  res.json(view);
};
export const create: RequestHandler = async (req, res) => {
  const details = detailsSchema.parse(req.body);
  const owner = req.account.owner;
  validate(details, req.account.email);
  requireThat(
    Date.parse(details.deadline) > Date.now(),
    'Choose a future registration deadline.',
    400
  );
  requireThat(
    (await events.countDocuments({ owner }, { limit: 50 })) < 50,
    'You can manage up to 50 events.'
  );
  await saveArtwork(owner, details, []);
  const id = randomUUID();
  await events.insertOne({
    _id: id,
    owner,
    details,
    created: Date.now(),
    revision: 1,
    phase: 'draft',
    version: 1,
    guests: [],
    team: []
  });
  res.status(201).json({ id });
};
const stale = 'The event changed. Reload to review the latest details.';
export const action: RequestHandler = async (req, res) => {
  const id = z.uuid().parse(req.params.id),
    input = command.parse(req.body),
    user = req.account.owner;
  const current = await loadEvent(id);
  if ('version' in input) requireThat(current.version === input.version, stale);
  if (current.details.price && ['checkout', 'publish', 'register'].includes(input.op)) {
    const owner = await activeOwner(current.owner);
    requireThat(owner && merchant(owner.email), 'Payments are unavailable for this event.', 409);
  }
  if (input.op === 'checkout' || input.op === 'refresh') {
    requireThat(
      current.guests.some((g) => g.user === user && g.status === 'payment'),
      'No outstanding payment.'
    );
    if (input.op === 'checkout')
      return res.json({ url: await checkout(id, user), message: 'Checkout is ready.' });
    return res.json({ message: await reconcile(id, user) });
  }
  if (input.op === 'delete') {
    requireThat(
      current.owner === user && current.phase === 'draft',
      'Only the owner can delete a draft.',
      403
    );
    await reviewArtwork(user);
    requireThat(
      (await events.deleteOne({ _id: id, revision: current.revision })).deletedCount,
      stale
    );
    return res.json({ message: 'Draft deleted.' });
  }
  if (input.op === 'edit') {
    manager(current, user);
    if (current.owner !== user) {
      requireThat(
        input.details.banner === current.details.banner &&
          input.details.price === current.details.price,
        'Only the owner can change the banner or fee.',
        403
      );
      const problem = issue(input.details);
      requireThat(!problem, problem, 400);
    } else {
      validate(input.details, req.account.email);
      if (input.details.banner !== current.details.banner)
        await saveArtwork(user, input.details, [current.details]);
    }
  }
  let teammate: string | undefined;
  if (input.op === 'team' && input.role !== 'remove') {
    requireThat(current.owner === user, 'Owner access required.', 403);
    const account = await accounts.findOne(
      {
        email: input.email,
        appId: { $exists: false },
        emailVerifiedAt: { $exists: true },
        suspended: { $ne: true }
      },
      { projection: { owner: 1 } }
    );
    requireThat(
      account && account.owner !== user,
      'Choose another verified portfolio account.',
      400
    );
    teammate = account.owner;
  }
  const message = await change(id, (e) => {
    if ('version' in input) requireThat(e.version === input.version, stale);
    requireThat(
      e.phase !== 'cancelled' || (input.op === 'team' && input.role === 'remove'),
      'This event was cancelled.'
    );
    const d = e.details,
      now = Date.now(),
      g = e.guests.find((row) => row.user === user);
    switch (input.op) {
      case 'replacePass': {
        requireThat(
          g?.status === 'confirmed' &&
            g.code === input.code &&
            !g.checked &&
            now < Date.parse(d.end),
          'This ticket has already changed or is no longer valid.'
        );
        g.code = randomUUID();
        return 'Ticket replaced. Earlier QR codes and PDFs no longer work.';
      }
      case 'updateRegistration':
      case 'register': {
        if (input.op === 'updateRegistration') {
          requireThat(
            g && !g.checked && now < Date.parse(d.deadline),
            'Registration changes have closed.'
          );
        } else {
          requireThat(
            !g && !e.guests.some((row) => row.email === req.account.email),
            'Already registered for this event.'
          );
        }
        requireThat(
          input.answers.length === d.questions.length &&
            d.questions.every((q, i) => {
              const answer = input.answers[i];
              return (
                (!q.required || !!answer) &&
                (!answer || !q.choices.length || q.choices.includes(answer))
              );
            }),
          'Answer the required questions and use the choices provided.',
          400
        );
        if (input.op === 'register') promote(e, now);
        const places = input.places?.toSorted((a, b) => a - b);
        if (places) {
          requireThat(
            d.numbered &&
              places.length <= (d.groupLimit ?? 1) &&
              new Set(places).size === places.length &&
              places.every((n) => n <= d.capacity),
            'Invalid seat selection.',
            400
          );
          const occupied = new Set(
            e.guests.flatMap((row) => (row === g ? [] : (row.places ?? [])))
          );
          requireThat(
            !places.some((n) => occupied.has(n)),
            'A seat was just taken. Review your selection.'
          );
        }
        if (input.op === 'updateRegistration' && g) {
          if (places) {
            requireThat(
              g.status !== 'waiting' && places.length === admissions(g),
              'Keep the same number of seats when editing.'
            );
            g.places = places;
          }
          g.name = input.name;
          g.answers = input.answers;
          if (g.code) g.code = randomUUID();
          return 'Registration updated.' + (g.code ? ' Download your updated ticket.' : '');
        }
        const state = availability(summary(e), now);
        requireThat(state === 'Open' || state === 'Waitlist', 'Registration is unavailable.');
        if (d.numbered)
          requireThat(
            state === 'Open' ? !!places : !places,
            state === 'Open'
              ? 'Select an available seat.'
              : 'Seats are full. Join the waiting list instead.'
          );
        const guest: Guest = {
          places,
          user,
          key: randomUUID(),
          name: input.name,
          email: req.account.email,
          answers: input.answers,
          status: 'waiting',
          registered: new Date(now).toISOString()
        };
        if (state === 'Open') admit(guest, e, now);
        else notify(guest, 'You joined the waiting list. We will contact you if a place opens.');
        e.guests.push(guest);
        return guest.status === 'waiting'
          ? 'Added to the waitlist.'
          : guest.status === 'payment'
            ? 'Seat reserved. Complete payment to receive your pass.'
            : 'Registered. Your ticket is ready.';
      }
      case 'withdraw': {
        requireThat(
          g && !g.checked && !g.paymentId && !g.link && !g.creating && now < Date.parse(d.start),
          'This registration cannot be withdrawn. Contact the host.'
        );
        e.guests = e.guests.filter((row) => row !== g);
        promote(e, now);
        return 'Registration withdrawn.';
      }
      case 'review': {
        requireThat(g?.checked, 'Check in before leaving feedback.', 403);
        g.review = { rating: input.rating, comment: input.comment };
        return 'Feedback saved.';
      }
      case 'scan': {
        requireThat(role(e, user), 'Staff access required.', 403);
        requireThat(
          e.phase !== 'draft' &&
            now >= Date.parse(d.start) - 2 * 3600000 &&
            now < Date.parse(d.end),
          'Check-in runs from two hours before the start until the event ends.'
        );
        const code = scanValue(id, input.code);
        const entry = e.guests.find((row) => row.code === code && row.status === 'confirmed');
        requireThat(code && entry, 'Invalid ticket for this event.', 404);
        requireThat(!entry.checked, 'Already checked in. Do not admit again.');
        entry.checked = new Date(now).toISOString();
        if (d.certificates) {
          entry.certificate = randomUUID();
          entry.certificateDate = attendanceDate(entry.checked, d.timeZone);
          notify(entry, 'Your attendance certificate is available on the event page.');
        }
        return (
          'Checked in · ' +
          entry.name +
          (entry.places ? ' · Admit ' + admissions(entry) + ' · ' + seatNames(entry) : '')
        );
      }
      case 'revoke': {
        manager(e, user);
        const entry = e.guests.find((row) => row.certificate === input.certificate);
        requireThat(entry, 'Certificate unavailable.', 404);
        delete entry.certificate;
        delete entry.certificateDate;
        if (entry.notice?.includes('certificate')) delete entry.notice;
        return 'Certificate revoked.';
      }
      case 'team': {
        requireThat(e.owner === user, 'Owner access required.', 403);
        e.team = e.team.filter((t) => t.email !== input.email && t.user !== teammate);
        if (input.role !== 'remove' && teammate) {
          requireThat(e.team.length < 20, 'A team can have up to 20 members.');
          e.team.push({ email: input.email, user: teammate, role: input.role });
        }
        e.version++;
        return 'Team updated.';
      }
      case 'edit': {
        manager(e, user);
        const next = input.details;
        requireThat(
          Date.parse(next.end) > now && (e.phase === 'draft' || Date.parse(d.end) > now),
          'Cannot edit an ended event or set a past end time.'
        );
        if (e.guests.length) {
          requireThat(
            next.start === d.start || !e.guests.some((row) => row.status === 'payment'),
            'Wait for active payment reservations to finish before rescheduling.'
          );
          requireThat(
            !!next.numbered === !!d.numbered &&
              (next.groupLimit ?? 1) === (d.groupLimit ?? 1) &&
              !e.guests.some((row) => row.places?.some((n) => n > next.capacity)),
            'Keep the seating plan and all assigned seats while registrations exist.'
          );
          requireThat(
            next.capacity >= reserved(e.guests),
            'Capacity cannot be lower than reserved places.'
          );
          requireThat(
            d.price === next.price &&
              d.certificates === next.certificates &&
              JSON.stringify(d.questions) === JSON.stringify(next.questions),
            'Price, certificates and questions are locked after registration begins.'
          );
          requireThat(
            !e.guests.some((v) => v.checked) ||
              (d.title === next.title && d.host === next.host && d.start === next.start),
            'Title, host and start are locked after attendance begins.'
          );
          if (d.start !== next.start || d.venue !== next.venue || d.end !== next.end)
            for (const row of e.guests) {
              notify(row, 'Your event schedule or venue changed. Review the latest details.');
              row.reminded = false;
            }
        }
        e.details = next;
        e.version++;
        promote(e);
        return 'Changes saved.';
      }
      case 'publish':
        manager(e, user);
        requireThat(e.phase === 'draft' || e.phase === 'paused', stale);
        requireThat(
          Date.parse(d.deadline) > now,
          'Set a future registration deadline before publishing.'
        );
        e.phase = 'open';
        e.version++;
        promote(e);
        return 'Event published.';
      case 'pause':
        manager(e, user);
        requireThat(e.phase === 'open' && now < Date.parse(d.end), stale);
        e.phase = 'paused';
        e.version++;
        return 'Registration paused.';
      case 'cancel':
        requireThat(user === e.owner, 'Owner access required.', 403);
        requireThat(
          e.phase !== 'draft' &&
            now < Date.parse(d.end) &&
            !e.guests.some((g) => g.checked || (g.link && g.status === 'payment') || g.creating),
          'Cannot cancel after check-in, after the end or while a payment link is active.'
        );
        e.phase = 'cancelled';
        e.version++;
        for (const row of e.guests)
          notify(row, 'This event was cancelled. Contact the organizer for any refund.');
        return 'Event cancelled.';
    }
  });
  res.json({ message });
};
