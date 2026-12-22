import {
  expiresSoon,
  inTime,
  hasClicks,
  librarySort,
  literalSearch,
  previousLabel
} from '../services/tool-library.ts';
import type { RequestHandler } from 'express';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { signal, countChanged } from '../services/live.ts';
import { links, tombstone, type RecordData } from '../models/short-links.ts';
import { slug, member, guest, custom, listing, rename, change } from '../schemas/short-links.ts';
import { origin } from '../config/env.ts';
import { member as currentMember } from '../services/tool-session.ts';
import { digest, token } from '../utils/crypto.ts';
import { normalizeDestination, type ShortLink } from '../shared/short-links.ts';

const day = 86400000;
const invalid = { error: 'Enter a public HTTPS website without credentials or a custom port.' };
const conflict = { error: 'This slug is taken. Choose another one.' };
const changed = { error: 'Account changed. Reload the page.' };
function summary(row: RecordData): ShortLink {
  return {
    slug: row['_id'],
    ...(row.label && { label: row.label }),
    redirect: row.redirect ?? 'instant',
    destination: row.destination,
    created: row.created.toISOString(),
    expires: row.expires?.toISOString() ?? null,
    clicks: row.clicks,
    paused: row.paused,
    limit: row.limit,
    version: row.version
  };
}

export const createLink: RequestHandler = async (req, res) => {
  const options = req.account ? custom.parse(req.body) : null;
  const input = options ?? guest.parse(req.body);
  if (options && options.member !== currentMember(req)) return res.status(409).json(changed);
  const url = normalizeDestination(input.destination, origin);
  if (!url) return res.status(400).json(invalid);
  const created = new Date();
  const expires = options
    ? options.expires
      ? new Date(options.expires)
      : null
    : new Date(created.getTime() + 7 * day);
  if (expires && expires <= created)
    return res.status(400).json({ error: 'Choose a future expiry date.' });
  const key = options ? null : token();
  // The unique MongoDB _id index arbitrates concurrent requests for the same name.
  for (let i = 0; i < 4; i++) {
    const row: RecordData = {
      _id: options?.slug ?? token().slice(0, 12),
      destination: url,
      ...(options?.label && { label: options.label }),
      redirect: options?.redirect ?? 'instant',
      created,
      expires,
      clicks: 0,
      limit: options?.limit ?? null,
      paused: false,
      version: 1,
      ...(key ? { guestHash: digest(key) } : { creator: req.account.owner })
    };
    try {
      await links.insertOne(row);
      if (row.creator) void signal('links', row.creator);
      return res.status(201).json({ link: summary(row), ...(key && { key }) });
    } catch (error) {
      if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
      if (options?.slug) return res.status(409).json(conflict);
    }
  }
  res.status(503).json({ error: 'No link available. Please try again.' });
};
export const available: RequestHandler = async (req, res) => {
  const name = slug.parse(req.query.slug);
  res.json({ available: !(await links.findOne({ _id: name }, { projection: { _id: 1 } })) });
};
export const listLinks: RequestHandler = async (req, res) => {
  const { page, search, member, exact, filter, order, scope } = listing.parse(req.body);
  if (member !== currentMember(req)) return res.status(409).json(changed);
  const text = literalSearch(search);
  // The receipt lookup always matches the exact slug, even when another link
  // has that slug in its private label or destination.
  const match = exact
    ? { _id: search }
    : !search
      ? {}
      : scope === 'slug'
        ? { _id: text }
        : { $or: [{ _id: text }, { destination: text }, { label: text }] };
  const rows = await links
    .find(
      { creator: req.account.owner, ...match, ...linkFilter(filter) },
      { maxTimeMS: 3500, sort: librarySort(order, 'clicks') }
    )
    .skip(page * 10)
    .limit(11)
    .toArray();
  res.json({ items: rows.slice(0, 10).map(summary), more: rows.length > 10 });
};

// Changing a private label must not invalidate a visitor's versioned redirect.
export const renameLink: RequestHandler = async (req, res) => {
  const input = rename.parse(req.body);
  if (input.member !== currentMember(req)) return res.status(409).json(changed);
  const result = await links.updateOne(
    { creator: req.account.owner, _id: input.slug, ...previousLabel(input.previous) },
    { $set: { label: input.label } }
  );
  if (!result.matchedCount)
    return res.status(409).json({ error: 'Link changed or unavailable. Refresh your library.' });
  if (result.modifiedCount) void signal('links', req.account.owner);
  res.status(204).end();
};

export const updateLink: RequestHandler = async (req, res) => {
  const action = change.parse(req.body);
  const filter = { _id: action.slug, creator: req.account.owner, version: action.version };
  const stale = { error: 'Link changed or unavailable. Refresh your library.' };
  if (action.action === 'delete') {
    const result = await links.updateOne(filter, tombstone);
    if (result.matchedCount) void signal('links', req.account.owner);
    return result.matchedCount ? res.status(204).end() : res.status(409).json(stale);
  }
  const url = action.action === 'edit' ? normalizeDestination(action.destination, origin) : null;
  if (action.action === 'edit' && !url) return res.status(400).json(invalid);
  const row = await links.findOneAndUpdate(
    { ...filter, ...withinLimits },
    {
      $set:
        action.action === 'pause'
          ? { paused: action.paused }
          : { destination: url!, ...(action.redirect && { redirect: action.redirect }) },
      $inc: { version: 1 }
    },
    { returnDocument: 'after' }
  );
  if (!row) return res.status(409).json(stale);
  void signal('links', req.account.owner);
  res.json(summary(row));
};
export const removeGuest: RequestHandler = async (req, res) => {
  const { slug: name, key } = z.strictObject({ slug, key: member }).parse(req.body);
  const result = await links.updateOne({ _id: name, guestHash: digest(key) }, tombstone);
  if (!result.matchedCount) return res.status(404).json({ error: 'Link unavailable.' });
  res.status(204).end();
};
const withinLimits = { $expr: { $and: [inTime, hasClicks] } };

// Keep the same precedence as linkState, including paused links that expire.
function linkFilter(filter: z.infer<typeof listing>['filter']) {
  switch (filter) {
    case 'active':
    case 'paused':
      return { ...withinLimits, paused: filter === 'paused' };
    case 'expired':
      return { $expr: { $not: [inTime] } };
    case 'exhausted':
      return { $expr: { $and: [inTime, { $not: [hasClicks] }] } };
    case 'expiring':
      return { $expr: { $and: [inTime, hasClicks, expiresSoon] } };
    default:
      return {};
  }
}
// Preview requests and HEAD checks never claim a click. Each redirect is
// authorized and counted in one write, including the final available click.
export function resolveLink(count: boolean): RequestHandler {
  return async (req, res) => {
    const name = slug.safeParse(req.params.slug);
    if (!name.success) return res.status(404).json({ error: 'Link not found.' });
    // A visitor continuing from a preview must see the address they reviewed.
    // Include its revision in the atomic claim so an edit cannot swap the target.
    const version = z.coerce.number().int().positive().optional().parse(req.query.version);
    const filter = { _id: name.data, paused: false, ...withinLimits, ...(version && { version }) };
    const projection = { destination: 1, version: 1, redirect: 1, creator: 1 };
    const claim = count && req.method !== 'HEAD';
    // An unreviewed countdown or confirmation only displays the destination.
    // The versioned follow-up performs the single counted redirect.
    const gated = { redirect: { $in: ['countdown', 'confirm'] as const } };
    const row = claim
      ? await links.findOneAndUpdate(
          version ? filter : { ...filter, $nor: [gated] },
          { $inc: { clicks: 1 } },
          { returnDocument: 'after', projection }
        )
      : await links.findOne(filter, { projection });
    if (row && claim) countChanged('links', row.creator);
    if (row)
      return res.json({
        destination: row.destination,
        version: row.version,
        ...(!claim && row.redirect && row.redirect !== 'instant' && { redirect: row.redirect })
      });
    if (claim && !version) {
      const pending = await links.findOne({ ...filter, ...gated }, { projection });
      if (pending)
        return res.json({
          destination: pending.destination,
          version: pending.version,
          redirect: pending.redirect
        });
    }
    const entry = await links.findOne(
      { _id: name.data },
      { projection: { paused: 1, version: 1 } }
    );
    if (!entry) return res.status(404).json({ error: 'Link not found.' });
    if (version && version !== entry.version)
      return res.status(409).json({ error: 'Link changed. Review its destination again.' });
    if (
      entry.paused &&
      (await links.findOne({ _id: name.data, ...withinLimits }, { projection: { _id: 1 } }))
    )
      return res.status(423).json({ error: 'Link paused.' });
    res.status(410).json({ error: 'Link expired or removed.' });
  };
}
