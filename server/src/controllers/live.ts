import { handleSchema } from '../shared/bio.ts';
import { createHash } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { subscribe, siteTopics, workspaceTopics, type Subscription } from '../services/live.ts';

function watch(scope: (req: Request) => Subscription): RequestHandler {
  return (req, res) => {
    const since = req.query.since;
    if (since !== undefined && (typeof since !== 'string' || !/^[\w-]{43}$/.test(since)))
      return res.status(400).json({ error: 'Invalid update cursor.' });
    const subscriptions = Object.entries(scope(req)).map(
      ([topic, id]) => [topic, topic + ':' + id] as const
    );
    const unsubscribe = subscribe({
      keys: subscriptions.map(([, key]) => key),
      check(snapshot) {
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
    });
    function release() {
      clearTimeout(timeout);
      unsubscribe();
    }
    function finish(result: object) {
      release();
      if (!res.destroyed) res.json(result);
    }
    // A heartbeat carries no data. Reconnect with the same cursor and recheck access.
    const timeout = setTimeout(() => finish({ heartbeat: true }), 20000);
    res.once('close', release);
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
export const watchBio = watch((req) => ({ bioPublic: handleSchema.parse(req.params.handle) }));
export const watchScreens = watch(() => ({ screens: 'portfolio' }));
export const watchRegistration = watch((req) => ({
  registration: req.application?.id ?? 'portfolio'
}));
// Reuse the identity connection and subscribe only to the open tool. The
// authenticated portfolio account determines scope, never a supplied owner ID.
export const watchIdentity = watch((req) => {
  const scope: Subscription = { identity: req.account.owner };
  const tool = req.query.tool;
  if (!req.application && (!tool || tool === 'overview')) scope.bookmarks = req.account.owner;
  if (!req.application && (tool === 'bio' || tool === 'links' || tool === 'qr'))
    scope[tool] = req.account.owner;
  if (!req.application && tool === 'overview') {
    scope.bio = req.account.owner;
    scope.links = req.account.owner;
    scope.qr = req.account.owner;
  }
  return scope;
});
