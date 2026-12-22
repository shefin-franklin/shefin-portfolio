import type { RequestHandler } from 'express';
import { summary } from '../services/workspace.ts';
import { member } from '../services/tool-session.ts';

export const workspace: RequestHandler = async (req, res) => {
  if (req.application) return res.sendStatus(404);
  if (req.body?.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Refresh to continue.' });
  const [links, qr] = await Promise.all([
    summary(req.account.owner, false),
    summary(req.account.owner, true)
  ]);
  res.json({ links, qr, bookmarks: req.account.bookmarks ?? [] });
};

export const toolSession: RequestHandler = (req, res) => {
  res.json({
    id: member(req),
    name: req.account.name,
    ...(req.account.bookmarks?.length && { bookmarks: req.account.bookmarks }),
    ...(req.account.personal?.logo && { logo: req.account.personal.logo }),
    ...(req.account.personal?.photo && { photo: req.account.personal.photo })
  });
};
