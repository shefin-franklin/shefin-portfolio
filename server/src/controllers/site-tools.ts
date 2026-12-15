import type { DashboardSummary } from '../dashboard-summary.ts';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { accounts, db, ping } from '../config/database.ts';
import { activity, expiry } from '../services/activity.ts';
import { initial } from '../portfolio-defaults.ts';
import { collection, load, commit, loadPublished, backups } from '../services/portfolio-store.ts';
import { fitsPortfolio } from '../services/portfolio-workflow.ts';
import { portfolioSchema } from '../portfolio-schema.ts';
import { mailtrapConfig, mailStatus, sendContactReply } from '../services/mailtrap.ts';
import { email } from '../schemas/input.ts';
import { apps } from './applications.ts';
import { ObjectId } from 'mongodb';
import { teamRole } from '../services/identity.ts';
import { isAdmin } from '../workflow.ts';

const inboxLimit = 200;
const inbox = db.collection<{
  replies?: {
    id: string;
    at: Date;
    by: string;
    subject: string;
    message: string;
    sandbox: boolean;
  }[];
  sending?: { id: string; until: Date };
  name: string;
  email: string;
  message: string;
  status: string;
  at: Date;
  expires: Date;
}>('inbox');
const visits = db.collection<{
  _id: string;
  day: string;
  path: string;
  views: number;
  visitors: number;
  expires: Date;
}>('visits');
const copy = z.object({
  title: z.string().trim().max(90),
  description: z.string().trim().max(320)
});
const messages = z.object({ missing: copy, error: copy, maintenance: copy });
const screens = db.collection<{ _id: string; messages: z.infer<typeof messages> }>('screens');
const sections = ['blog', 'projects'] as const;
export const contact: RequestHandler = async (req, res) => {
  const fields = z
    .object({
      name: z.string().trim().min(1).max(80),
      email,
      message: z.string().trim().min(5).max(3000)
    })
    .parse(req.body);
  await inbox.insertOne({ ...fields, status: 'New', at: new Date(), expires: expiry(180) });
  res.status(201).json({ ok: true });
};
export const track: RequestHandler = async (req, res) => {
  const { path, first } = z
    .object({
      path: z.string().regex(/^\/(?:(blog|projects)(\/[a-z0-9-]{1,100})?)?$/),
      first: z.boolean()
    })
    .parse(req.body);
  if (
    req.get('dnt') === '1' ||
    req.get('sec-gpc') === '1' ||
    /bot|crawler|spider/i.test(req.get('user-agent') ?? '')
  )
    return res.sendStatus(204);
  const [, section, slug] = path.split('/');
  if (
    slug &&
    (section === 'blog' || section === 'projects') &&
    !(await loadPublished())[section].some((v) => v.slug === slug)
  )
    return res.sendStatus(204);
  const day = new Date().toISOString().slice(0, 10);
  await visits.updateOne(
    { _id: day + path },
    {
      $setOnInsert: { day, path, expires: expiry(90) },
      $inc: { views: 1, visitors: first ? 1 : 0 }
    },
    { upsert: true }
  );
  res.sendStatus(204);
};
export const readScreens: RequestHandler = async (_req, res) =>
  res.json((await screens.findOne({ _id: 'site' }))?.messages ?? {});
export const writeScreens: RequestHandler = async (req, res) => {
  await screens.updateOne(
    { _id: 'site' },
    { $set: { messages: messages.parse(req.body) } },
    { upsert: true }
  );
  res.json({ ok: true });
};
function describe(event: string, status: number) {
  if (status >= 500) return 'Service failure · ' + status;
  if (status >= 400) return 'Update failed · ' + status;
  if (event.endsWith('submitted')) return 'New submission for review';
  if (event.includes('/admin/reviews')) {
    if (event.endsWith('approve')) return 'Review approved';
    if (event.endsWith('return')) return 'Changes requested';
    if (event.endsWith('withdraw')) return 'Review withdrawn';
  }
  if (event.includes('/maintenance') || event.includes('/schedule'))
    return 'Maintenance settings updated';
  if (event.includes('/history/')) return 'Portfolio restored';
  if (event.includes('/admin/portfolio')) return 'Portfolio changes saved';
  return event;
}

// Store only read IDs per user. Reading a notification never modifies a shared enquiry.
const receipts = db.collection<{ _id: string; ids: string[] }>('notice_receipts');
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
  const admin = isAdmin(teamRole(req.account));
  const [rows, letters, receipt] = await Promise.all([
    activity
      .find({
        app: 'portfolio',
        $or: [
          { event: /reviews|portfolio|Published|Maintenance|tools\/(schedule|history)/ },
          { status: { $gte: 500 } }
        ]
      })
      .sort({ at: -1 })
      .limit(50)
      .toArray(),
    admin
      ? inbox
          .find({ status: { $ne: 'Archived' } }, { projection: { name: 1, at: 1 } })
          .sort({ at: -1 })
          .limit(50)
          .toArray()
      : [],
    receipts.findOne({ _id: req.account.owner })
  ]);
  const read = new Set(receipt?.ids);
  const changes = rows.map(({ _id, event, status, at, actor }) => ({
    id: _id.toHexString(),
    at,
    status,
    event: describe(event, status),
    actor: admin ? actor : undefined,
    destination:
      status >= 400
        ? admin
          ? 'activity'
          : undefined
        : event.includes('/reviews') || event.endsWith('submitted')
          ? 'reviews'
          : admin
            ? 'activity'
            : undefined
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
// The overview polls frequently. Exclude article bodies, full proposals and contact details.
async function summary(): Promise<DashboardSummary> {
  const now = Date.now();
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(now - (6 - i) * 86400000).toISOString().slice(0, 10)
  );
  const [site, access, enquiries, traffic] = await Promise.all([
    collection.findOne(
      { _id: 'site' },
      {
        projection: {
          maintenance: 1,
          window: 1,
          'submissions.area': 1,
          'blog.title': 1,
          'blog.slug': 1,
          'blog.published': 1,
          'blog.publishAt': 1,
          'projects.title': 1,
          'projects.slug': 1,
          'projects.published': 1,
          'projects.publishAt': 1
        }
      }
    ),
    accounts.countDocuments({ appId: { $exists: false }, accessRequest: { $exists: true } }),
    // Count the same window of messages that the inbox can display.
    inbox
      .find({ expires: { $gt: new Date(now) } }, { projection: { status: 1 } })
      .sort({ at: -1 })
      .limit(inboxLimit)
      .toArray(),
    visits
      .aggregate<{ _id: string; views: number }>([
        { $match: { day: { $gte: days[0] } } },
        { $group: { _id: '$day', views: { $sum: '$views' } } }
      ])
      .toArray()
  ]);
  const portfolio = site ?? initial;
  const drafts: DashboardSummary['drafts'] = [];
  const upcoming: DashboardSummary['upcoming'] = [];
  if (site?.window) {
    const { start, end } = site.window;
    if (Date.parse(start) > now)
      upcoming.push({ title: 'Maintenance starts', at: start, kind: 'Site' });
    if (Date.parse(end) > now) upcoming.push({ title: 'Maintenance ends', at: end, kind: 'Site' });
  }
  const content = sections.map((section) => {
    const items = portfolio[section];
    let published = 0,
      scheduled = 0;
    for (const { title, slug, published: visible, publishAt } of items) {
      if (!visible) drafts.push({ section, title, slug });
      else if (publishAt && Date.parse(publishAt) > now) {
        scheduled++;
        upcoming.push({ title, at: publishAt, kind: section === 'blog' ? 'Blog' : 'Project' });
      } else published++;
    }
    return { section, published, scheduled, drafts: items.length - published - scheduled };
  });
  return {
    maintenance: portfolio.maintenance,
    content,
    enquiries: enquiries.filter((row) => row.status === 'New').length,
    reviews: (site?.submissions?.length ?? 0) + access,
    drafts: drafts.slice(0, 4),
    upcoming: upcoming.toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(0, 4),
    traffic: days.map((day) => ({ day, views: traffic.find(({ _id }) => _id === day)?.views ?? 0 }))
  };
}

export const report: RequestHandler = async (req, res) => {
  const tab = req.params.tab;
  if (tab === 'summary') return res.json(await summary());
  if (tab === 'activity') {
    const owned = await apps
      .find({ owner: req.account.owner }, { projection: { name: 1 } })
      .toArray();
    const names = new Map(owned.map(({ _id, name }) => [_id, name]));
    names.set('portfolio', 'Portfolio');
    const events = await activity
      .find({ app: { $in: [...names.keys()] } })
      .sort({ at: -1 })
      .limit(150)
      .toArray();
    return res.json(events.map((row) => ({ ...row, app: names.get(row.app) })));
  }
  if (tab === 'inbox') {
    return res.json(
      await inbox
        .find({ expires: { $gt: new Date() } }, { projection: { sending: 0 } })
        .sort({ at: -1 })
        .limit(inboxLimit)
        .toArray()
    );
  }
  if (tab === 'analytics')
    return res.json(
      await visits
        .aggregate([
          {
            $match: {
              day: { $gte: new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10) }
            }
          },
          { $group: { _id: '$path', views: { $sum: '$views' }, visitors: { $sum: '$visitors' } } },
          { $sort: { views: -1 } }
        ])
        .toArray()
    );
  if (tab === 'health') {
    const start = Date.now();
    const ok = await ping().then(
      () => true,
      () => false
    );
    const config = mailtrapConfig(process.env);
    return res.json({
      uptime: Math.floor(process.uptime()),
      database: ok,
      ms: Date.now() - start,
      mail: config ? (config.sandbox ? 'Sandbox' : 'Live') : 'Unconfigured',
      delivery: mailStatus
    });
  }
  if (tab === 'screens') return readScreens(req, res, () => {});
  const { approved, window, submissions } = await load();
  if (tab === 'schedule')
    return res.json({
      revision: approved.revision,
      window,
      maintenance: approved.maintenance,
      entries: sections.flatMap((section) =>
        approved[section]
          .filter((e) => e.publishAt && e.published)
          .map((e) => ({ title: e.title, section, at: e.publishAt }))
      )
    });
  if (tab === 'bin') {
    // Project only identifiers and titles. Newest version wins for each removed URL.
    const present = new Set(
      sections.flatMap((section) => approved[section].map((entry) => section + '/' + entry.slug))
    );
    const items = [];
    const cursor = backups
      .find(
        {},
        {
          projection: {
            at: 1,
            'site.blog.title': 1,
            'site.blog.slug': 1,
            'site.projects.title': 1,
            'site.projects.slug': 1
          }
        }
      )
      .sort({ _id: -1 });
    for await (const { _id, site, at } of cursor) {
      for (const section of sections)
        for (const { slug, title } of site[section]) {
          const path = section + '/' + slug;
          if (present.has(path)) continue;
          present.add(path);
          items.push({ section, slug, title, at, id: _id });
        }
    }
    return res.json({ revision: approved.revision, items });
  }
  if (tab === 'history') {
    const snapshots = await backups
      .find({}, { projection: { at: 1 } })
      .sort({ _id: -1 })
      .toArray();
    return res.json({
      snapshots: snapshots.map(({ _id, at }) => ({ id: _id, at })),
      revision: approved.revision,
      open: submissions.map((s) => s.area)
    });
  }
  res.status(404).json({ error: 'Report not found.' });
};
const available = () => ({
  $or: [{ sending: { $exists: false } }, { 'sending.until': { $lte: new Date() } }]
});
export const reply: RequestHandler = async (req, res) => {
  const { id, replyId, subject, message, sandbox } = z
    .strictObject({
      id: z.string().regex(/^[a-f0-9]{24}$/),
      replyId: z.uuid(),
      subject: z
        .string()
        .trim()
        .min(1)
        .max(150)
        .regex(/^[^\r\n]+$/),
      message: z.string().trim().min(1).max(4000),
      sandbox: z.boolean()
    })
    .parse(req.body);
  const config = mailtrapConfig(process.env);
  if (!config) return res.status(503).json({ error: 'Configure Mailtrap before sending replies.' });
  if (config.sandbox !== sandbox)
    return res.status(409).json({ error: 'Email delivery mode changed. Refresh before sending.' });
  const enquiryId = new ObjectId(id);
  // Reserve the enquiry across API replicas. A short lease allows recovery after a crash.
  const letter = await inbox.findOneAndUpdate(
    {
      _id: enquiryId,
      ...available(),
      'replies.id': { $ne: replyId },
      expires: { $gt: new Date() }
    },
    { $set: { sending: { id: replyId, until: new Date(Date.now() + 60000) } } }
  );
  if (!letter) {
    const existing = await inbox.findOne({ _id: enquiryId, expires: { $gt: new Date() } });
    if (!existing)
      return res.status(404).json({ error: 'This enquiry has expired or was deleted.' });
    const prior = existing.replies?.find((r) => r.id === replyId);
    if (prior) {
      if (prior.subject !== subject || prior.message !== message || prior.sandbox !== sandbox)
        return res.status(409).json({
          error: 'This reply was already sent. Open a new reply to send another message.'
        });
      return res.json({ ok: true, sandbox });
    }
    return res
      .status(409)
      .json({ error: 'A reply is already being sent. Refresh before trying again.' });
  }
  const lock = { _id: enquiryId, 'sending.id': replyId };
  try {
    await sendContactReply(config, letter.email, subject, message);
  } catch {
    await inbox.updateOne(lock, { $unset: { sending: 1 } });
    return res
      .status(502)
      .json({ error: 'Mailtrap did not confirm the reply. Check delivery before retrying.' });
  }
  const record = { id: replyId, subject, message, sandbox, by: req.account.email, at: new Date() };
  const saved = await inbox.updateOne(lock, {
    $unset: { sending: 1 },
    $push: { replies: { $each: [record], $slice: -20 } },
    ...(!sandbox && letter.status === 'New' && { $set: { status: 'Read' } })
  });
  if (!saved.matchedCount)
    return res.status(409).json({
      error: 'Mailtrap accepted the reply but history could not be updated. Do not resend.'
    });
  res.json({ ok: true, sandbox });
};
export const mailAction: RequestHandler = async (req, res) => {
  const { id, status } = z
    .object({
      id: z.string().regex(/^[a-f0-9]{24}$/),
      status: z.enum(['New', 'Read', 'Archived', 'Delete'])
    })
    .parse(req.body);
  const filter = { _id: new ObjectId(id), ...available() };
  const changed =
    status === 'Delete'
      ? (await inbox.deleteOne(filter)).deletedCount
      : (await inbox.updateOne(filter, { $set: { status } })).matchedCount;
  if (!changed)
    return res
      .status(409)
      .json({ error: 'Message unavailable or sending a reply. Refresh and retry.' });
  res.json({ ok: true });
};
export const schedule: RequestHandler = async (req, res) => {
  const { revision, window } = z
    .object({
      revision: z.int(),
      window: z
        .object({ start: z.iso.datetime({ precision: 3 }), end: z.iso.datetime({ precision: 3 }) })
        .nullable()
    })
    .parse(req.body);
  const state = await load();
  if (revision !== state.approved.revision)
    return res.status(409).json({ error: 'Refresh before changing this schedule.' });
  if (
    window &&
    (Date.parse(window.start) <= Date.now() ||
      window.end <= window.start ||
      state.approved.maintenance)
  )
    return res
      .status(400)
      .json({ error: 'Choose a future start and a later end while the site is live.' });
  if (!window && state.window && state.approved.maintenance) state.approved.maintenance = false;
  state.window = window ?? undefined;
  if (!(await commit(state))) return res.status(409).json({ error: 'Refresh before scheduling.' });
  res.json({ ok: true });
};
export const snapshot: RequestHandler = async (req, res) => {
  const id = z.coerce.number().int().nonnegative().parse(req.params.id);
  const saved = await backups.findOne({ _id: id });
  if (!saved) return res.status(404).json({ error: 'Snapshot expired.' });
  const old = portfolioSchema.parse(saved.site);
  const state = await load();
  if (req.method !== 'POST') {
    const deleted = sections.flatMap((section) =>
      old[section]
        .filter((e) => !state.approved[section].some((v) => v.slug === e.slug))
        .map((e) => section + '/' + e.slug)
    );
    return res.json({ site: old, deleted });
  }
  const { revision, section, slug } = z
    .object({
      revision: z.int(),
      section: z.enum(sections).optional(),
      slug: z.string().max(100).optional()
    })
    .parse(req.body);
  if ((section === undefined) !== (slug === undefined))
    return res.status(400).json({ error: 'Provide both section and slug for an entry restore.' });
  if (
    revision !== state.approved.revision ||
    state.submissions.some((s) => !section || s.area === section)
  )
    return res
      .status(409)
      .json({ error: 'Refresh and resolve any open reviews before restoring.' });
  if (section) {
    const entry = old[section].find((e) => e.slug === slug);
    if (!entry) return res.status(404).json({ error: 'Version not found.' });
    // Always restore a single entry as a draft, even if the original was live.
    delete entry.publishAt;
    const entries = state.approved[section];
    const current = entries.findIndex((e) => e.slug === slug);
    // Restoring text should not reorder the rest of the homepage.
    entries.splice(current < 0 ? old[section].indexOf(entry) : current, current < 0 ? 0 : 1, {
      ...entry,
      published: false
    });
  } else state.approved = { ...old, revision, maintenance: state.approved.maintenance };
  if (
    !portfolioSchema.safeParse(state.approved).success ||
    !fitsPortfolio(state.approved, state.submissions)
  )
    return res.status(409).json({ error: 'Restore would exceed the portfolio limits.' });
  state.history.unshift({
    author: req.account.email,
    by: req.account.email,
    area: section ?? 'profile',
    at: new Date().toISOString(),
    decision: 'Restored version ' + id + (slug ? ' · ' + slug : '')
  });
  state.history = state.history.slice(0, 50);
  if (!(await commit(state))) return res.status(409).json({ error: 'Refresh before restoring.' });
  res.json({ ok: true });
};
