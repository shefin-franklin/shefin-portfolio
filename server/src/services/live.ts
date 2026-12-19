import { createHash, randomUUID } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { db } from '../config/database.ts';

// Only invalidation tokens are shared. Data still comes from the authenticated,
// permission-checked read endpoints. No event history or payloads are retained.
type Version = { _id: string; version: string; at: Date; expires: Date };
const versions = db.collection<Version>('live_versions');
const siteTopics = ['inbox', 'analytics', 'activity', 'notices', 'portfolio', 'screens'] as const;
const workspaceTopics = [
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
  | 'appActivity'
  | 'links'
  | 'qr'
  | 'identity';
type Subscription = Partial<Record<Topic, string>>;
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
    const rows = await versions.find({ _id: { $in: keys } }).toArray();
    const snapshot = new Map(rows.map(({ _id, at, version }) => [_id, { at, version }]));
    for (const listener of pending) if (waiting.has(listener)) listener.check(snapshot);
  } catch {
    // Keep the last cursor. The shared timer and the client heartbeat both retry.
  } finally {
    checking = false;
    if (queued.size) void poll();
  }
}

function watch(scope: (req: Request) => Subscription): RequestHandler {
  return (req, res) => {
    const since = req.query.since;
    if (since !== undefined && (typeof since !== 'string' || !/^[\w-]{43}$/.test(since)))
      return res.status(400).json({ error: 'Invalid update cursor.' });
    const subscriptions = Object.entries(scope(req)).map(
      ([topic, id]) => [topic, topic + ':' + id] as const
    );
    const listener = {
      keys: subscriptions.map(([, key]) => key),
      check(snapshot: Snapshot) {
        const tokens = Object.fromEntries(
          subscriptions.map(([topic, key]) => [topic, snapshot.get(key)?.version ?? ''])
        );
        const cursor = createHash('sha256').update(JSON.stringify(tokens)).digest('base64url');
        if (cursor === since) return;
        // Catch writes during initial server rendering and hydration.
        const recent =
          since === undefined
            ? subscriptions
                .filter(([, key]) => (snapshot.get(key)?.at?.getTime() ?? 0) > Date.now() - 5000)
                .map(([topic]) => topic)
            : undefined;
        finish({ cursor, tokens, recent });
      }
    };
    function release() {
      clearTimeout(timeout);
      waiting.delete(listener);
      queued.delete(listener);
      if (!waiting.size) {
        clearInterval(timer);
        timer = undefined;
      }
    }
    function finish(result: object) {
      release();
      if (!res.destroyed) res.json(result);
    }
    // A heartbeat carries no data. Reconnect with the same cursor and recheck access.
    const timeout = setTimeout(() => finish({ heartbeat: true }), 20000);
    res.once('close', release);
    waiting.add(listener);
    queued.add(listener);
    timer ??= setInterval(() => {
      if (streaming && Date.now() - lastSweep < 5000) return;
      lastSweep = Date.now();
      wake();
    }, 1000);
    void poll();
  };
}

export const watchDashboard = watch((req) => {
  const app = req.application?.id ?? 'portfolio';
  const topics: Subscription = {
    accounts: app,
    registration: app,
    applications: req.account.owner
  };
  for (const topic of workspaceTopics) topics[topic] = req.dataOwner;
  if (!req.application) {
    // Visitors should only wake dashboards displaying the analytics report.
    for (const topic of siteTopics) {
      if (topic !== 'analytics' || req.query.analytics === '1') topics[topic] = 'portfolio';
    }
    topics.appActivity = req.account.owner;
    topics.devices = req.account.owner;
    topics.receipts = req.account.owner;
  }
  return topics;
});
export const watchScreens = watch(() => ({ screens: 'portfolio' }));
export const watchRegistration = watch((req) => ({
  registration: req.application?.id ?? 'portfolio'
}));
// Reuse the identity connection and subscribe only to the open tool. The
// authenticated portfolio account determines scope, never a supplied owner ID.
export const watchIdentity = watch((req) => {
  const scope: Subscription = { identity: req.account.owner };
  const tool = req.query.tool;
  if (!req.application && (tool === 'links' || tool === 'qr')) scope[tool] = req.account.owner;
  if (!req.application && tool === 'overview') {
    scope.links = req.account.owner;
    scope.qr = req.account.owner;
  }
  return scope;
});

// Deliver the first scan immediately, then merge bursts so a popular link
// cannot make the owner's library refetch on every request.
const counters = new Map<string, boolean>();
export function countChanged(topic: 'qr' | 'links', creator?: string) {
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

// Route templates come from Express. Scope identifiers always come from the
// resolved account/application, never a subscription selected by the browser.
export const announceChanges: RequestHandler = (req, res, next) => {
  if (
    !['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
    !req.path.startsWith('/api/auth/oauth/')
  )
    return next();
  res.once('finish', () => {
    if (res.statusCode >= 300 && !(res.statusCode === 303 && res.locals.auditActor)) return;
    if (req.route?.path === '/logout' && !res.locals.endedSession) return;
    const app = req.application?.id ?? 'portfolio';
    // A login in a different tab can replace another account's session.
    // Wake both scopes so previous devices and private libraries recheck it.
    if (res.locals.previousOwner) {
      void signal('identity', res.locals.previousOwner);
      if (!req.application) void signal('devices', res.locals.previousOwner);
    }
    switch (req.route?.path) {
      case '/api/contact':
      case '/admin/tools/inbox':
      case '/admin/tools/inbox/reply':
        void signal('inbox');
        break;
      case '/admin/tools/notices':
        void signal('receipts', req.account.owner);
        break;
      case '/admin/tools/screens':
        void signal('screens');
        break;
      case '/devices/:id':
      case '/factor':
      case '/admin/tools/factor':
      case '/admin/tools/devices/:id':
        void signal('devices', req.account.owner);
        void signal('identity', req.account.owner);
        void signal('accounts', app);
        break;
      case '/admin/registration':
        void signal('registration', app);
        break;
      case '/admin/applications':
      case '/admin/applications/:id':
        void signal('applications', req.account.owner);
        break;
      case '/products':
      case '/products/:id':
        void signal('products', req.dataOwner);
        break;
      case '/users':
      case '/users/:id':
        void signal('users', req.dataOwner);
        break;
      case '/admin/accounts':
      case '/admin/accounts/:id':
      case '/signup':
      case '/oauth/:provider/callback':
      case '/oauth/finish':
      case '/oauth/disconnect':
      case '/login':
      case '/logout':
      case '/reset':
      case '/me':
      case '/password':
        void signal('accounts', app);
        if (res.locals.changedOwner) void signal('identity', res.locals.changedOwner);
        if (res.locals.changedOwner && !req.application)
          void signal('devices', res.locals.changedOwner);
        break;
    }
  });
  next();
};
