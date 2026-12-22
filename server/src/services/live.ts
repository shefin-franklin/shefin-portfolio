import { randomUUID } from 'node:crypto';
import { db } from '../lib/mongo.ts';

// Only invalidation tokens are shared. Data still comes from the authenticated,
// permission-checked read endpoints. No event history or payloads are retained.
type Version = { _id: string; version: string; at: Date; expires: Date };
const versions = db.collection<Version>('live_versions');
export const siteTopics = [
  'bioReports',
  'inbox',
  'analytics',
  'activity',
  'notices',
  'portfolio',
  'screens'
] as const;
export const workspaceTopics = [
  'products',
  'users',
  'chat',
  'kanban',
  'notifications',
  'profile',
  'account',
  'preferences'
] as const;
type Topic =
  | (typeof siteTopics)[number]
  | (typeof workspaceTopics)[number]
  | 'accounts'
  | 'registration'
  | 'applications'
  | 'devices'
  | 'receipts'
  | 'bioPublic'
  | 'bio'
  | 'bookmarks'
  | 'appActivity'
  | 'links'
  | 'qr'
  | 'identity';
export type Subscription = Partial<Record<Topic, string>>;
type Snapshot = Map<string, Pick<Version, 'at' | 'version'>>;
type Listener = { keys: string[]; check: (snapshot: Snapshot) => void };
const waiting = new Set<Listener>();
const queued = new Set<Listener>();
let timer: ReturnType<typeof setInterval> | undefined;
let checking = false;
let streaming = false;
let lastSweep = 0;

// Atlas and replica sets wake the other API instances on writes. Only the
// key crosses this boundary. The reader still loads its own scoped snapshot.
export async function watchVersions() {
  const topology = await db.command({ hello: 1 });
  if (!topology.setName && topology.msg !== 'isdbgrid') return;
  const stream = versions.watch();
  try {
    streaming = true;
    for await (const change of stream) {
      if (change.operationType === 'invalidate') break;
      if ('documentKey' in change && change.documentKey) {
        const { _id: key } = change.documentKey;
        if (typeof key === 'string') wake(key);
      }
    }
  } finally {
    streaming = false;
    await stream.close();
  }
}

function wake(id?: string) {
  for (const listener of waiting) {
    if (!id || listener.keys.includes(id)) queued.add(listener);
  }
  if (queued.size) void poll();
}

export async function signal(topic: Topic, scope = 'portfolio') {
  try {
    const id = topic + ':' + scope;
    await versions.updateOne(
      { _id: id },
      {
        $set: {
          version: randomUUID(),
          at: new Date(),
          expires: new Date(Date.now() + 30 * 86400000)
        }
      },
      { upsert: true }
    );
    wake(id);
  } catch {
    // A notification failure must never turn a committed write into a failed save.
    console.error('Live update unavailable');
  }
}

// Coalesce concurrent connects and writes. The same bounded query also picks up
// writes on other API instances and recovers after a missed notification.
async function poll() {
  if (checking) return;
  checking = true;
  const pending = [...queued];
  queued.clear();
  try {
    const keys = [...new Set(pending.flatMap((listener) => listener.keys))];
    if (!keys.length) return;
    const rows = await versions.find({ _id: { $in: keys } }, { timeoutMS: 3500 }).toArray();
    const snapshot = new Map(rows.map(({ _id, at, version }) => [_id, { at, version }]));
    for (const listener of pending) if (waiting.has(listener)) listener.check(snapshot);
  } catch {
    // Keep the last cursor. The shared timer and the client heartbeat both retry.
  } finally {
    checking = false;
    if (queued.size) void poll();
  }
}

// One timer serves all open requests. Detach on completion or disconnect
// so a stale listener cannot be called by a poll already in flight.
export function subscribe(listener: Listener) {
  waiting.add(listener);
  queued.add(listener);
  timer ??= setInterval(() => {
    if (streaming && Date.now() - lastSweep < 5000) return;
    lastSweep = Date.now();
    wake();
  }, 1000);
  void poll();
  return () => {
    waiting.delete(listener);
    queued.delete(listener);
    if (!waiting.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

// Deliver the first scan immediately, then merge bursts so a popular link
// cannot make the owner's library refetch on every request.
const counters = new Map<string, boolean>();
export function countChanged(topic: 'qr' | 'links' | 'bio', creator?: string) {
  if (!creator) return;
  const key = topic + ':' + creator;
  if (counters.has(key)) {
    counters.set(key, true);
    return;
  }
  function emit() {
    counters.set(key, false);
    void signal(topic, creator);
    setTimeout(() => {
      if (counters.get(key)) emit();
      else counters.delete(key);
    }, 2000).unref();
  }
  emit();
}
