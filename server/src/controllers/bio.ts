import { reviewArtwork, saveArtwork } from '../services/artwork.ts';
import type { Request, RequestHandler } from 'express';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { origin } from '../config/env.ts';
import { bios, type BioRecord } from '../models/bio.ts';
import { workspace, publicBio, notifyBio } from '../services/bio.ts';
import { member } from '../services/tool-session.ts';
import { teamRole } from '../services/identity.ts';
import { signal, countChanged } from '../services/live.ts';
import { normalizeDestination } from '../shared/short-links.ts';
import {
  maxHandles,
  type UsernameState,
  bioSchema,
  handleSchema,
  reasons,
  validateBio,
  type BioReport
} from '../shared/bio.ts';

const reserved = new Set([
  'admin',
  'support',
  'official',
  'security',
  'moderator',
  'help',
  'login',
  'register',
  'settings',
  'account',
  'api',
  'shefin',
  'shefin-dev',
  'shefin-franklin',
  'shefinfranklin'
]);
function restriction(req: Request, current: BioRecord | null, handle: string) {
  if (current?.handle === handle) return 'current';
  if (handle === 'builder' || (reserved.has(handle) && teamRole(req.account) !== 'Owner'))
    return 'reserved';
  if (current?.handles && current.handles.length >= maxHandles && !current.handles.includes(handle))
    return 'limited';
  return null;
}

export const username: RequestHandler = async (req, res) => {
  if (req.query.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Refresh the page.' });
  const owner = req.account.owner;
  const current = await bios.findOne(
    { _id: owner },
    { projection: { handle: 1, handles: 1, version: 1, blocked: 1, 'live.handle': 1 } }
  );
  const state: UsernameState = {
    handle: current?.handle,
    version: current?.version ?? 0,
    blocked: !!current?.blocked,
    published: !!current?.live
  };
  if (req.query.handle !== undefined) {
    const handle = handleSchema.parse(req.query.handle);
    const status = restriction(req, current, handle);
    state.status =
      status ??
      ((await bios.findOne({ handles: handle, _id: { $ne: owner } }, { projection: { _id: 1 } }))
        ? 'taken'
        : 'available');
  }
  res.json(state);
};

const version = z.number().int().nonnegative();
const identity = { member: z.string().length(64), version };
const input = z.union([
  z.strictObject({ ...identity, action: z.literal('rename'), handle: handleSchema }),
  z.strictObject({ ...identity, action: z.enum(['publish', 'draft']), page: bioSchema }),
  z.strictObject({ ...identity, action: z.literal('unpublish') })
]);
const stale = {
  error: 'This page changed on another device. Reload the latest version before saving.'
};

export const myBio: RequestHandler = async (req, res) => {
  if (req.query.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Refresh the page.' });
  res.json(workspace(await bios.findOne({ _id: req.account.owner })));
};

export const saveBio: RequestHandler = async (req, res) => {
  const data = input.parse(req.body);
  if (data.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Refresh the page.' });
  const owner = req.account.owner;
  const current = await bios.findOne({ _id: owner });
  if ((current ? current.version : 0) !== data.version) return res.status(409).json(stale);
  const next = data.version + 1;
  const patch: Partial<BioRecord> = { version: next };
  const desired =
    data.action === 'rename'
      ? data.handle
      : data.action === 'unpublish'
        ? undefined
        : data.page.handle;
  if (desired) {
    const status = restriction(req, current, desired);
    if (status === 'reserved') return res.status(400).json({ error: 'This username is reserved.' });
    if (status === 'limited')
      return res.status(409).json({ error: 'Use one of your previously published usernames.' });
    if (data.action !== 'draft' && current?.blocked)
      return res.status(403).json({ error: 'This page is hidden by a moderator.' });
    if (data.action !== 'draft') {
      patch.handle = desired;
      // Only keep aliases once a public page has existed.
      patch.handles = current?.revision
        ? [...new Set([...(current.handles ?? []), desired])]
        : [desired];
    }
  }
  if (data.action === 'rename') {
    // Never promote draft changes or private account fields while renaming.
    if (current?.draft) patch.draft = { ...current.draft, handle: data.handle };
    if (current?.live) {
      patch.live = { ...current.live, handle: data.handle };
      patch.revision = next;
    }
  } else if (data.action === 'unpublish') {
    if (!current?.live) return res.status(409).json(stale);
    await reviewArtwork(owner);
  } else {
    const page = data.page;
    const error = validateBio(page, origin);
    if (error) return res.status(400).json({ error });
    if (data.action === 'draft' && current?.handle && current.handle !== page.handle)
      return res.status(409).json({
        error: 'Change your username from Profile or publish this page to update the address.'
      });
    for (const link of page.links) link.url = normalizeDestination(link.url, origin)!;
    await saveArtwork(owner, page, [current?.draft, current?.live, req.account.personal]);
    patch.draft = page;
    if (data.action === 'publish') {
      patch.live = page;
      patch.revision = next;
    }
  }
  try {
    // The version matches edits and moderation, independent of traffic counters.
    const row = await bios.findOneAndUpdate(
      { _id: owner, version: data.version },
      { $set: patch, ...(data.action === 'unpublish' && { $unset: { live: 1 } }) },
      { returnDocument: 'after', upsert: !current }
    );
    if (!row) return res.status(409).json(stale);
    notifyBio(row, data.action !== 'draft');
    if (current?.handle && current.handle !== row.handle) {
      void signal('bioPublic', current.handle);
      void signal('bioReports');
    }
    res.json(workspace(row));
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
    res
      .status(409)
      .json(
        error.keyPattern?.handle || error.keyPattern?.handles
          ? { error: 'Username taken. Choose a different username.' }
          : stale
      );
  }
};

export const readBio: RequestHandler = async (req, res) => {
  const result = await publicBio(handleSchema.parse(req.params.handle));
  if (!result) return res.status(404).json({ error: 'Page unavailable.' });
  res.json(result);
};

const event = z.strictObject({ revision: version, link: z.uuid().optional() });
export const countBio: RequestHandler = async (req, res) => {
  const { revision, link } = event.parse(req.body);
  const handle = handleSchema.parse(req.params.handle);
  const page = await publicBio(handle);
  if (!page || page.revision !== revision || (link && !page.links.some((l) => l.id === link)))
    return res.status(404).end();
  const row = await bios.findOneAndUpdate(
    { handle, revision, live: { $exists: true }, blocked: { $ne: true } },
    { $inc: { [link ? 'clicks.' + link : 'views']: 1 } },
    { projection: { _id: 1 } }
  );
  if (row) countChanged('bio', row['_id']);
  res.status(204).end();
};

export const reportBio: RequestHandler = async (req, res) => {
  const { revision, reason } = z
    .strictObject({ revision: version, reason: z.enum(reasons) })
    .parse(req.body);
  const result = await bios.updateOne(
    {
      handle: handleSchema.parse(req.params.handle),
      revision,
      live: { $exists: true },
      blocked: { $ne: true }
    },
    { $inc: { reports: 1 }, $set: { reason, reportedAt: new Date() } }
  );
  if (!result.matchedCount)
    return res.status(404).json({ error: 'Page changed. Refresh and try again.' });
  void signal('bioReports');
  res.status(204).end();
};

export const reviewBios: RequestHandler = async (req, res) => {
  const query = z
    .string()
    .trim()
    .toLowerCase()
    .max(32)
    .parse(req.query.handle ?? '');
  const rows = await bios
    .find(
      {
        draft: { $exists: true },
        ...(query
          ? { handles: handleSchema.parse(query) }
          : { $or: [{ reports: { $gt: 0 } }, { blocked: true }] })
      },
      { projection: { handle: 1, 'live.name': 1, version: 1, blocked: 1, reports: 1, reason: 1 } }
    )
    .sort({ reportedAt: -1 })
    .limit(100)
    .toArray();
  res.json(
    rows.map((row): BioReport => ({
      handle: row.handle!,
      name: row.live?.name ?? '',
      published: !!row.live,
      version: row.version,
      reports: row.reports ?? 0,
      reason: row.reason,
      blocked: !!row.blocked
    }))
  );
};

export const moderateBio: RequestHandler = async (req, res) => {
  const data = z
    .strictObject({
      handle: handleSchema,
      version,
      reports: version,
      action: z.enum(['hide', 'restore', 'dismiss'])
    })
    .parse(req.body);
  const row = await bios.findOneAndUpdate(
    {
      handle: data.handle,
      version: data.version,
      ...(data.reports
        ? { reports: data.reports }
        : { $or: [{ reports: 0 }, { reports: { $exists: false } }] }),
      draft: { $exists: true }
    },
    {
      $set: { reports: 0, ...(data.action !== 'dismiss' && { blocked: data.action === 'hide' }) },
      $unset: { reason: 1 },
      $inc: { version: 1 }
    },
    { returnDocument: 'after' }
  );
  if (!row) return res.status(409).json(stale);
  notifyBio(row, true);
  void signal('bioReports');
  res.json({ ok: true });
};
