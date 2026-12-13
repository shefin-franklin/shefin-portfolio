import { readPortfolio, savePortfolio } from '../controllers/portfolio.ts';
import { readOverview } from '../controllers/overview.ts';
import { Router } from 'express';
import { recordController } from '../controllers/records.ts';
import * as state from '../controllers/state.ts';
import { requireAccount, requireAdmin } from '../middleware/auth.ts';
export const dashboard = Router();
dashboard.use(requireAccount, requireAdmin);
dashboard.get('/admin/session', (_req, res) => res.sendStatus(204));
dashboard.route('/admin/portfolio').get(readPortfolio).put(savePortfolio);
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
