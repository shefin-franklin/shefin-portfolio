import type { RequestHandler } from 'express';
import { signal } from '../services/live.ts';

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
