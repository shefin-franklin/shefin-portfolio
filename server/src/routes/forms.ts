import { Router } from 'express';
import { requireAccount } from '../middleware/auth.ts';
import { trafficLimit } from '../middleware/limits.ts';
import { member } from '../services/tool-session.ts';
import {
  mine,
  detail,
  publicForm,
  submit,
  create,
  update,
  responses,
  attachment
} from '../controllers/forms.ts';
export const formRoutes = Router();
formRoutes.get('/public/:id', publicForm);
formRoutes.post('/public/:id', trafficLimit(15), submit);
formRoutes.get('/v1/:id/responses', trafficLimit(30), responses);
formRoutes.use(requireAccount, (req, res, next) => {
  if (!req.account.emailVerifiedAt || req.account.appId)
    return res.status(403).json({ error: 'Verify your portfolio email first.' });
  if (req.query.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Reload to continue.' });
  next();
});
formRoutes.get('/mine', mine);
formRoutes.post('/create', trafficLimit(10), create);
formRoutes.get('/:id', detail);
formRoutes.post('/:id', trafficLimit(60), update);
formRoutes.get('/:id/responses', responses);
formRoutes.get('/:id/files/:row', attachment);
