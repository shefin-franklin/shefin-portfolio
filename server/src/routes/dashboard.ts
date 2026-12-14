import { generate, status, coverLimit, upload, uploadLimit } from '../controllers/covers.ts';
import { issueDemo } from '../controllers/demo.ts';
import {
  createAccount,
  changeRegistration,
  adminLimit,
  listAccounts,
  manageAccount
} from '../controllers/accounts.ts';
import {
  listApplications,
  saveApplication,
  selectApplication
} from '../controllers/applications.ts';
import { teamRole } from '../services/identity.ts';
import { readPortfolio, savePortfolio, reviews, decide } from '../controllers/portfolio.ts';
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
dashboard.get('/admin/team', (req, res) => res.json({ role: teamRole(req.account) }));
dashboard.use(
  ['/admin/portfolio', '/admin/covers', '/admin/reviews'],
  selectApplication,
  (req, res, next) => {
    if (req.application) return res.status(403).json({ error: 'Switch to Portfolio first.' });
    next();
  }
);
dashboard.post('/admin/covers/upload', uploadLimit, upload);
dashboard.post('/admin/covers', coverLimit, generate);
dashboard.get('/admin/covers/:id', status);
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
dashboard.use(requireAdmin);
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
