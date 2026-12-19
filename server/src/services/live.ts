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
  | 'identity';
type Subscription = Partial<Record<Topic, string>>;
type Snapshot = Map<string, Pick<Version, 'at' | 'version'>>;
const waiting = new Set<{ keys: string[]; check: (snapshot: Snapshot) => void }>();
let timer: ReturnType<typeof setInterval> | undefined;
let checking = false;
let rerun = false;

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
    if ([...waiting].some((listener) => listener.keys.includes(id))) void poll();
  } catch {
    // A notification failure must never turn a committed write into a failed save.
    console.error('Live update unavailable');
  }
}

// Coalesce concurrent connects and writes. The same bounded query also picks up
// writes on other API instances and recovers after a missed notification.
async function poll() {
  if (checking) {
    rerun = true;
    return;
  }
  checking = true;
  const pending = [...waiting];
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
    if (rerun) {
      rerun = false;
      void poll();
    }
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
    timer ??= setInterval(() => void poll(), 1000);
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
export const watchIdentity = watch((req) => ({ identity: req.account.owner }));

// Route templates come from Express. Scope identifiers always come from the
// resolved account/application, never a subscription selected by the browser.
export const announceChanges: RequestHandler = (req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  res.once('finish', () => {
    if (res.statusCode >= 300) return;
    if (req.route?.path === '/logout' && !res.locals.endedSession) return;
    const app = req.application?.id ?? 'portfolio';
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
