import { reviewBios, moderateBio } from '../controllers/bio.ts';
import { watchDashboard } from '../controllers/live.ts';
import { inspect, searchReport, checkLink } from '../controllers/search.ts';
import { selectApplication } from '../middleware/application.ts';
import { notices, readNotices } from '../controllers/notifications.ts';
import { report } from '../controllers/reports.ts';
import { readScreens, writeScreens } from '../controllers/screens.ts';
import { mailAction, reply } from '../controllers/inbox.ts';
import { schedule, snapshot } from '../controllers/recovery.ts';
import { configureFactor, devices } from '../controllers/security.ts';
import { issueDemo } from '../controllers/demo.ts';
import { createAccount, manageAccount } from '../controllers/accounts.ts';
import { changeRegistration, listAccounts } from '../controllers/account-directory.ts';
import { adminLimit } from '../middleware/limits.ts';
import { listApplications, saveApplication } from '../controllers/applications.ts';
import { teamRole } from '../services/identity.ts';
import {
  readPortfolio,
  savePortfolio,
  setChristmas,
  setMaintenance,
  reviews,
  decide
} from '../controllers/portfolio.ts';
import { readOverview } from '../controllers/overview.ts';
import { Router } from 'express';
import { recordController } from '../controllers/records.ts';
import * as state from '../controllers/state.ts';
import { requireAccount, requireAdmin } from '../middleware/auth.ts';
export const dashboard = Router();
// Every dashboard endpoint, including notices and session probes, is admin-only.
dashboard.use(requireAccount, requireAdmin);
dashboard.get('/admin/session', (req, res) =>
  res.set('X-Portfolio-Role', teamRole(req.account)).sendStatus(204)
);
dashboard.get('/admin/updates', selectApplication, watchDashboard);
dashboard.get('/admin/team', (req, res) =>
  res.json({ role: teamRole(req.account), name: req.account.name })
);
dashboard.use(
  ['/admin/portfolio', '/admin/reviews', '/admin/tools'],
  selectApplication,
  (req, res, next) => {
    if (req.application) return res.status(403).json({ error: 'Switch to Portfolio first.' });
    next();
  }
);
dashboard.patch('/admin/portfolio/maintenance', setMaintenance);
dashboard.patch('/admin/portfolio/christmas', setChristmas);
dashboard.route('/admin/portfolio').get(readPortfolio).put(savePortfolio);
dashboard.route('/admin/reviews').get(reviews).post(adminLimit, decide);
dashboard.get('/admin/accounts', selectApplication, listAccounts);
dashboard.post('/admin/accounts/:id', selectApplication, adminLimit, manageAccount);
dashboard.post('/admin/demo', selectApplication, adminLimit, issueDemo);
dashboard.route('/admin/tools/notices').get(notices).patch(readNotices);
dashboard.get('/admin/tools/devices', devices);
dashboard.delete('/admin/tools/devices/:id', devices);
dashboard.post('/admin/tools/factor', adminLimit, configureFactor);
dashboard.get('/admin/tools/search', searchReport);
dashboard.post('/admin/tools/check', adminLimit, checkLink);
dashboard.post('/admin/tools/inspect', adminLimit, inspect);
dashboard.get('/admin/tools/screens', readScreens);
dashboard.route('/admin/tools/bios').get(reviewBios).post(adminLimit, moderateBio);
dashboard.get('/admin/tools/:tab', report);
dashboard.put('/admin/tools/screens', writeScreens);
dashboard.post('/admin/tools/inbox', mailAction);
dashboard.post('/admin/tools/inbox/reply', adminLimit, reply);
dashboard.post('/admin/tools/schedule', schedule);
dashboard.route('/admin/tools/history/:id').get(snapshot).post(snapshot);
dashboard.route('/admin/applications').get(listApplications).post(saveApplication);
dashboard.patch('/admin/applications/:id', saveApplication);
dashboard.use(selectApplication);

dashboard.post('/admin/accounts', adminLimit, createAccount);
dashboard.patch('/admin/registration', adminLimit, changeRegistration);

dashboard.get('/overview', readOverview);
for (const name of ['products', 'users'] as const) {
  const c = recordController(name);
  dashboard
    .route('/' + name)
    .get(c.list)
    .post(c.create);
  dashboard
    .route('/' + name + '/:id')
    .get(c.read)
    .put(c.update)
    .delete(c.remove);
}
dashboard.get('/state', state.readDashboardState);
dashboard.route('/state/:key').get(state.read).put(state.write);
