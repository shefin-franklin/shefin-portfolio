import { signal } from './live.ts';
import { MongoServerError } from 'mongodb';
import { db } from '../config/database.ts';
import { initial } from '../portfolio-defaults.ts';
import { portfolioSchema, type Portfolio } from '../portfolio-schema.ts';
import type { ReviewData, Submission } from '../workflow.ts';

type Window = { start: string; end: string };
export type Snapshot = { _id: number; at: Date; expires: Date; site: Portfolio };
export const backups = db.collection<Snapshot>('portfolio_backups');
type Stored = Portfolio & {
  _id: string;
  window?: Window;
  submissions?: Submission[];
  history?: ReviewData['history'];
};
export const collection = db.collection<Stored>('portfolio');
// Invalid persisted data is a server fault, never a visitor validation error.
class StoredPortfolioError extends Error {}
function parseStored(value: unknown) {
  const result = portfolioSchema.safeParse(value);
  if (!result.success) throw new StoredPortfolioError('Invalid stored portfolio');
  return result.data;
}

export async function load() {
  const doc = await collection.findOne({ _id: 'site' });
  const approved = parseStored(doc ?? initial);
  return {
    window: doc?.window,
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

export async function loadPublished() {
  const live = await collection.findOne(
    { _id: 'site' },
    { projection: { submissions: 0, history: 0 } }
  );
  const site = parseStored(live ?? initial);
  const now = Date.now();
  return {
    ...site,
    maintenance: maintenanceAt(site.maintenance, live?.window, now),
    projects: site.projects.filter(
      (item) => item.published && (!item.publishAt || Date.parse(item.publishAt) <= now)
    ),
    blog: site.blog.filter(
      (item) => item.published && (!item.publishAt || Date.parse(item.publishAt) <= now)
    )
  };
}

// Long polling works through the frontend proxy without streaming support.
// Notify local readers on commit and check for writes from other API instances.
const waiting = new Set<(revision: number) => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function notify(revision: number) {
  for (const send of waiting) send(revision);
}
export async function latestRevision() {
  const site = await collection.findOne({ _id: 'site' }, { projection: { revision: 1 } });
  return site?.revision ?? initial.revision;
}

export type State = Awaited<ReturnType<typeof load>>;
let onCommit: ((state: State) => void) | undefined;
export function observeSchedule(listener: (state: State) => void) {
  onCommit = listener;
  return () => {
    if (onCommit === listener) onCommit = undefined;
  };
}
// Only the writer that still owns this revision may publish and wake readers.
export async function commit(state: State) {
  const { revision } = state.approved;

  try {
    // Write the previous approved version before replacing it. Concurrent
    // writers share the same immutable snapshot for the same revision.
    const at = new Date();
    await backups.updateOne(
      { _id: revision },
      {
        $setOnInsert: { site: state.original, at, expires: new Date(at.getTime() + 30 * 86400000) }
      },
      { upsert: true }
    );
    const write = await collection.replaceOne(
      { _id: 'site', revision },
      {
        ...state.approved,
        ...(state.window && { window: state.window }),
        revision: revision + 1,
        submissions: state.submissions,
        history: state.history
      },
      { upsert: revision === 0 }
    );
    if (write.matchedCount || write.upsertedCount) {
      state.approved.revision = revision + 1;
      notify(state.approved.revision);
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
      if (change.operationType === 'invalidate') break;
      if (waiting.size) notify(await latestRevision());
    }
  } finally {
    streaming = false;
    await stream.close();
  }
}

let checking = false;
let lastCheck = 0;
// One poller serves all open connections on this process.
export function subscribe(send: (revision: number) => void) {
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
