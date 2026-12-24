import { Router } from 'express';
import { requireAccount } from '../middleware/auth.ts';
import { trafficLimit } from '../middleware/limits.ts';
import { discover, mine, create, detail, action } from '../controllers/events.ts';
import { member } from '../services/tool-session.ts';
export const eventRoutes = Router();
eventRoutes.get('/discover', discover);
eventRoutes.get('/public/:id', detail);
eventRoutes.use(requireAccount);
eventRoutes.use((req, res, next) => {
  if (!req.account.emailVerifiedAt || req.account.appId)
    return res.status(403).json({ error: 'Verify your portfolio email first.' });
  if (req.query.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Reload to continue.' });
  next();
});
eventRoutes.get('/mine', mine);
eventRoutes.post('/create', trafficLimit(10), create);
eventRoutes.get('/:id', detail);
eventRoutes.post('/:id', trafficLimit(150), action);
