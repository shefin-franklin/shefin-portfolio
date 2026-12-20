import { signal } from './live.ts';
import { db } from '../config/database.ts';
import type { RequestHandler } from 'express';
export const expiry = (days: number) => new Date(Date.now() + days * 86400000);
export const activity = db.collection<{
  at: Date;
  actor: string;
  event: string;
  target?: string;
  status: number;
  expires: Date;
  app: string;
  request?: string;
}>('activity');
export function record(
  actor: string,
  event: string,
  status = 200,
  target?: string,
  app = 'portfolio',
  request?: string,
  appOwner?: string
) {
  return activity
    .insertOne({ at: new Date(), actor, event, status, target, app, request, expires: expiry(90) })
    .then(() => {
      if (appOwner && app !== 'portfolio' && !event.startsWith('GET '))
        void signal('appActivity', appOwner);
      if (app === 'portfolio') {
        if (!event.startsWith('GET ')) void signal('activity');
        if (
          status >= 500 ||
          /reviews|portfolio|Published|Maintenance|tools\/(schedule|history)/.test(event)
        )
          void signal('notices');
      }
    })
    .catch(() => console.error('Activity log unavailable'));
}
const verbs = new Set([
  'approve',
  'return',
  'withdraw',
  'verify',
  'reset',
  'cancel',
  'resend',
  'delete',
  'edit',
  'suspend',
  'restore',
  'revoke',
  'warning',
  'message',
  'enable',
  'disable',
  'regenerate',
  'start'
]);
export const audit: RequestHandler = (req, res, next) => {
  res.once('finish', () => {
    if (req.method === 'GET' && !res.locals.auditActor && res.statusCode < 500) return;
    // The private library uses POST so account identifiers and search terms
    // stay out of URLs. Its periodic refreshes are reads, not admin actions.
    if (
      ['/api/auth/overview', '/api/short-links/mine', '/api/qr/mine'].includes(req.path) &&
      res.statusCode < 400
    )
      return;
    // Only authenticated identities or an address proven by a successful login/reset.
    const actor = req.account?.email ?? res.locals.auditActor;
    if (!actor && res.statusCode < 500) return;
    if (res.statusCode === 503 && res.get('Retry-After') === '60' && req.path === '/api/portfolio')
      return;
    const path = req.route?.path;
    if (typeof path !== 'string' || path === '/admin/tools/notices' || path.endsWith('/updates'))
      return;
    const action =
      ['/admin/reviews', '/admin/accounts/:id', '/admin/tools/factor', '/factor'].includes(path) &&
      verbs.has(req.body?.action)
        ? ' · ' + req.body.action
        : '';
    // Keep content, messages, credentials, codes and session tokens out of the log.
    const target = path.endsWith('/devices/:id') ? '' : String(req.params?.id ?? '').slice(0, 12);
    void record(
      actor ?? 'System',
      path === '/oauth/:provider/callback' && res.locals.auditActor
        ? 'Signed in via ' + req.params.provider
        : req.method + ' ' + path + action,
      res.statusCode,
      res.locals.auditTarget ?? target,
      req.application?.id,
      res.get('X-Request-Id'),
      res.locals.appOwner
    );
  });
  next();
};
