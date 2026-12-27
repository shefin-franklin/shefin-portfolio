import { isDeepStrictEqual } from 'node:util';
import { pagePath } from '../shared/page-head.ts';
import { publicDates, type PageDates } from './public-dates.ts';
import { publicPage, type PublicView, type PublicPage } from '../shared/public-page.ts';
import { publishedEntries } from './published-entries.ts';
import { signal } from './live.ts';
import { MongoServerError } from 'mongodb';
import { db } from '../lib/mongo.ts';
import { initial } from '../shared/portfolio-defaults.ts';
import { portfolioSchema, type Portfolio } from '../shared/portfolio-schema.ts';
import type { ReviewData, Submission } from '../shared/workflow.ts';

type Window = { start: string; end: string };
export type Snapshot = { _id: number; at: Date; expires: Date; site: Portfolio };
export const backups = db.collection<Snapshot>('portfolio_backups');
type Stored = Portfolio & {
  _id: string;
  gradeSeeded?: boolean;
  bioSeeded?: boolean;
  shortenerSeeded?: boolean;
  qrSeeded?: boolean;
  splitSeeded?: boolean;
  csvSeeded?: boolean;
  labSeeded?: boolean;
  window?: Window;
  modified?: PageDates;
  submissions?: Submission[];
  history?: ReviewData['history'];
};
export const collection = db.collection<Stored>('portfolio');
// Invalid persisted data is a server fault, never a visitor validation error.
class StoredPortfolioError extends Error {}
/** Validate stored documents and discard database-only fields before rendering. */
function parseStored(value: unknown) {
  const result = portfolioSchema.safeParse(value);
  if (!result.success) throw new StoredPortfolioError('Invalid stored portfolio');
  return result.data;
}

/** Load editable content and a separate pre-edit copy for backups and conflict checks. */
export async function load() {
  const doc = await collection.findOne({ _id: 'site' });
  const approved = parseStored(doc ?? initial);
  return {
    // New portfolios include all tools. Keep migration markers outside
    // editable data and backups so deletion or restoration never reseeds it.
    gradeSeeded: !doc || !!doc.gradeSeeded,
    bioSeeded: !doc || !!doc.bioSeeded,
    shortenerSeeded: !doc || !!doc.shortenerSeeded,
    qrSeeded: !doc || !!doc.qrSeeded,
    splitSeeded: !doc || !!doc.splitSeeded,
    csvSeeded: !doc || !!doc.csvSeeded,
    labSeeded: !doc || !!doc.labSeeded,
    window: doc?.window,
    modified: doc?.modified ?? {},
    original: structuredClone(approved),
    approved,
    submissions: (doc?.submissions ?? []).map((submission) => ({
      ...submission,
      // Older proposals predate editable profile links. Preserve any omitted links.
      proposed: parseStored({
        ...submission.proposed,
        linkedin: submission.proposed.linkedin ?? approved.linkedin,
        socialLinks: submission.proposed.socialLinks ?? approved.socialLinks
      })
    })),
    history: doc?.history ?? []
  };
}

// Reads can land between a window boundary and the scheduler's next tick.
export function maintenanceAt(manual: boolean, window?: Window, now = Date.now()) {
  return window ? Date.parse(window.start) <= now && now < Date.parse(window.end) : manual;
}

/** Read only the public document fields. All reads and notifications use the same visibility rules. */
export async function loadPublished(section?: 'blog' | 'projects') {
  return (await loadPublication(section)).site;
}

/** Read dates and content atomically. Dates are only used for published URLs. */
export async function loadPublication(section?: 'blog' | 'projects') {
  // Exclude the opposite collection at the database boundary. With large posts
  // this avoids transferring and validating an entire unused section per request.
  const omit = section === 'blog' ? 'projects' : section === 'projects' ? 'blog' : undefined;
  const live = await collection.findOne(
    { _id: 'site' },
    { timeoutMS: 5000, projection: { submissions: 0, history: 0, ...(omit && { [omit]: 0 }) } }
  );
  const data = live ?? initial;
  const site = parseStored(omit ? { ...data, [omit]: [] } : data);
  return { site: publishedAt(site, live?.window), modified: live?.modified };
}

/** Never expose scheduled entries early, including between a deadline and a scheduler tick. */
function publishedAt(site: Portfolio, window?: Window) {
  const now = Date.now();
  return {
    ...site,
    maintenance: maintenanceAt(site.maintenance, window, now),
    projects: publishedEntries(site.projects, now),
    blog: publishedEntries(site.blog, now)
  };
}

// Generate a public view only when a listener needs it. Tabs on the same page
// share the promise, including the database read for a cross-instance wakeup.
type Publication = Awaited<ReturnType<typeof loadPublication>>;
// Share only overlapping HTTP reads with the same database projection.
// Never cache completed results or reuse a pending read after a known write.
type Section = 'blog' | 'projects' | undefined;
const pending = new Map<Section, Promise<Publication>>();
export async function readPublicResponse(section?: Section) {
  let read = pending.get(section);
  if (!read) {
    read = loadPublication(section).finally(() => {
      if (pending.get(section) === read) pending.delete(section);
    });
    pending.set(section, read);
  }
  const { site, modified } = await read;
  // Controllers replace arrays when selecting a detail page or home highlights.
  return { site: { ...site }, modified };
}

export function publicViews(local?: Publication) {
  let source: Promise<Publication> | undefined;
  const pages = new Map<string, Promise<PublicPage>>();
  return (view: PublicView, slug?: string) => {
    const key = view + '/' + (slug ?? '');
    const existing = pages.get(key);
    if (existing) return existing;
    source ??= local ? Promise.resolve(local) : loadPublication();
    const result = source.then(({ site, modified }) =>
      publicPage(site, view, slug, modified?.[pagePath(view, slug)])
    );
    pages.set(key, result);
    return result;
  };
}
type Listener = (revision: number, views?: ReturnType<typeof publicViews>) => void;
const waiting = new Set<Listener>();
let timer: ReturnType<typeof setInterval> | undefined;

/** A successful local commit already has the approved document in memory. */
function notify(revision: number, publication?: Publication) {
  if (!waiting.size) return;
  const views = publicViews(publication);
  for (const send of waiting) send(revision, views);
}

/** An indexed revision probe avoids loading all article bodies on heartbeats. */
export async function latestRevision() {
  const site = await collection.findOne(
    { _id: 'site' },
    { timeoutMS: 5000, projection: { revision: 1 } }
  );
  return site?.revision ?? initial.revision;
}

export type State = Awaited<ReturnType<typeof load>>;
let onCommit: ((state: State) => void) | undefined;
/** The scheduler listens for local commits without keeping browser polling alive. */
export function observeSchedule(listener: (state: State) => void) {
  onCommit = listener;
  return () => {
    if (onCommit === listener) onCommit = undefined;
  };
}
// The current revision may stay unchanged for months. Renew its retention
// without duplicating large documents or overwriting the original content.
async function saveSnapshot(site: Portfolio, at: Date, beforeEdit = false) {
  // A checkpoint can already exist when a revision is edited. Check its
  // content before allowing a write to replace the only remaining good copy.
  const saved = await backups.findOneAndUpdate(
    { _id: site.revision },
    {
      $setOnInsert: { site, ...(!beforeEdit && { at }) },
      // The recycle bin uses this timestamp as the removal date.
      $max: { expires: new Date(at.getTime() + 30 * 86400000), ...(beforeEdit && { at }) }
    },
    { upsert: true, returnDocument: 'after', timeoutMS: 10000 }
  );
  if (!saved || !isDeepStrictEqual(parseStored(saved.site), site))
    throw new StoredPortfolioError('Invalid snapshot');
}

export async function checkpoint() {
  const doc = await collection.findOne(
    { _id: 'site' },
    { projection: { submissions: 0, history: 0 }, timeoutMS: 10000 }
  );
  if (!doc) return;
  const site = parseStored(doc);
  await saveSnapshot(site, new Date());
}

// Only the writer that still owns this revision may publish and wake readers.
export async function commit(state: State) {
  const { revision } = state.approved;

  try {
    // Write the previous approved version before replacing it. Concurrent
    // writers share the same immutable snapshot for the same revision.
    const at = new Date();
    await saveSnapshot(state.original, at, true);
    const modified = publicDates(state.original, state.approved, state.modified, at);
    const write = await collection.replaceOne(
      { _id: 'site', revision },
      {
        ...state.approved,
        gradeSeeded: state.gradeSeeded,
        bioSeeded: state.bioSeeded,
        shortenerSeeded: state.shortenerSeeded,
        qrSeeded: state.qrSeeded,
        splitSeeded: state.splitSeeded,
        csvSeeded: state.csvSeeded,
        labSeeded: state.labSeeded,
        modified,
        ...(state.window && { window: state.window }),
        revision: revision + 1,
        submissions: state.submissions,
        history: state.history
      },
      { upsert: revision === 0 }
    );
    if (write.matchedCount || write.upsertedCount) {
      pending.clear();
      state.approved.revision = revision + 1;
      state.modified = modified;
      if (waiting.size)
        notify(state.approved.revision, {
          site: publishedAt(state.approved, state.window),
          modified
        });
      onCommit?.(state);
      void signal('portfolio');
      return true;
    }
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
  }
  return false;
}

// A replica set (including Atlas) can wake readers on other API instances.
// Standalone MongoDB and interrupted streams retain the shared polling fallback.
let streaming = false;
export async function watchChanges() {
  const topology = await db.command({ hello: 1 });
  if (!topology.setName && topology.msg !== 'isdbgrid') return;
  const stream = collection.watch([{ $match: { 'documentKey._id': 'site' } }]);
  try {
    streaming = true;
    for await (const change of stream) {
      pending.clear();
      if (change.operationType === 'invalidate') break;
      if (waiting.size) {
        // Read the newest published document once, even if several writes
        // arrived before MongoDB delivered this event.
        const publication = await loadPublication();
        notify(publication.site.revision, publication);
      }
    }
  } finally {
    streaming = false;
    await stream.close();
  }
}

let checking = false;
let lastCheck = 0;
// One poller serves all open connections on this process.
export function subscribe(send: Listener) {
  waiting.add(send);
  timer ??= setInterval(() => {
    if (checking || (streaming && Date.now() - lastCheck < 5000)) return;
    checking = true;
    lastCheck = Date.now();
    latestRevision()
      .then(notify)
      .catch(() => {
        // A failed check must not cancel all the outstanding subscriptions.
      })
      .finally(() => {
        checking = false;
      });
  }, 1000);

  return () => {
    waiting.delete(send);
    if (!waiting.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
