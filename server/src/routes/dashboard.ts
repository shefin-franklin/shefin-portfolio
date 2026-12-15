import { inspect, searchReport, checkLink } from '../controllers/search.ts';
import * as tools from '../controllers/site-tools.ts';
import { configureFactor, devices } from '../services/security.ts';
import { issueDemo } from '../controllers/demo.ts';
import { createAccount, manageAccount } from '../controllers/accounts.ts';
import { changeRegistration, listAccounts } from '../controllers/account-directory.ts';
import { adminLimit } from '../middleware/limits.ts';
import {
  listApplications,
  saveApplication,
  selectApplication
} from '../controllers/applications.ts';
import { teamRole } from '../services/identity.ts';
import {
  readPortfolio,
  savePortfolio,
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
dashboard.use(requireAccount);
dashboard.use((req, res, next) => {
  const role = teamRole(req.account);
  if (role === 'Member') return res.status(403).json({ error: 'Team access required.' });
  res.set('X-Portfolio-Role', role);
  next();
});
dashboard.get('/admin/session', (_req, res) => res.sendStatus(204));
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
dashboard.patch('/admin/portfolio/maintenance', requireAdmin, setMaintenance);
dashboard.route('/admin/portfolio').get(readPortfolio).put(savePortfolio);
dashboard.route('/admin/reviews').get(reviews).post(adminLimit, decide);
dashboard.get('/admin/applications', (req, res, next) => {
  if (['Owner', 'Admin'].includes(teamRole(req.account))) return next();
  res.json([{ id: 'portfolio', name: 'Portfolio' }]);
});
const support: import('express').RequestHandler = (req, res, next) => {
  if (teamRole(req.account) === 'Manager' && !req.application) return next();
  return requireAdmin(req, res, next);
};
dashboard.get('/admin/accounts', selectApplication, support, listAccounts);
dashboard.post('/admin/accounts/:id', selectApplication, support, adminLimit, manageAccount);
dashboard.post('/admin/demo', selectApplication, support, adminLimit, issueDemo);
dashboard.route('/admin/tools/notices').get(tools.notices).patch(tools.readNotices);
dashboard.use(requireAdmin);
dashboard.get('/admin/tools/devices', devices);
dashboard.delete('/admin/tools/devices/:id', devices);
dashboard.post('/admin/tools/factor', adminLimit, configureFactor);
dashboard.get('/admin/tools/search', searchReport);
dashboard.post('/admin/tools/check', adminLimit, checkLink);
dashboard.post('/admin/tools/inspect', adminLimit, inspect);
dashboard.get('/admin/tools/:tab', tools.report);
dashboard.put('/admin/tools/screens', tools.writeScreens);
dashboard.post('/admin/tools/inbox', tools.mailAction);
dashboard.post('/admin/tools/inbox/reply', adminLimit, tools.reply);
dashboard.post('/admin/tools/schedule', tools.schedule);
dashboard.route('/admin/tools/history/:id').get(tools.snapshot).post(tools.snapshot);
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
