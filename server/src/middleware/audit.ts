import type { RequestHandler } from 'express';
import { record } from '../services/activity.ts';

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
    // Personal reading choices do not belong in the admin activity stream.
    if (req.route?.path === '/bookmarks' && res.statusCode < 500) return;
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
