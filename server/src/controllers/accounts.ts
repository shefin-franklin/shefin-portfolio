import type { RequestHandler } from 'express';
import { z } from 'zod';
import { accounts } from '../config/database.ts';
import { address, administrator } from '../services/identity.ts';
import { token } from '../utils/crypto.ts';

export const listAccounts: RequestHandler = async (req, res) => {
  const { q, page } = z
    .object({
      q: z.string().trim().max(254).default(''),
      page: z.coerce.number().int().min(1).max(100000).default(1)
    })
    .parse(req.query);
  const search = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const emailSearch = req.application
    ? { ...search, $regex: '^' + req.application.id + ':.*' + search.$regex }
    : search;
  const scope = {
    appId: req.application?.id ?? { $exists: false },
    ...(q && { $or: [{ name: search }, { _id: emailSearch }] })
  };
  const rows = await accounts
    .find(scope, { projection: { name: 1, owner: 1, appId: 1, emailVerifiedAt: 1, suspended: 1 } })
    .sort({ name: 1, _id: 1 })
    .skip((page - 1) * 25)
    .limit(26)
    .toArray();
  res.json({
    more: rows.length > 25,
    items: rows.slice(0, 25).map((a) => ({
      id: a.owner,
      name: a.name,
      email: address(a),
      verified: !!a.emailVerifiedAt,
      admin: administrator(a),
      suspended: !!a.suspended
    }))
  });
};

export const manageAccount: RequestHandler = async (req, res) => {
  const { action } = z
    .object({ action: z.enum(['suspend', 'restore', 'revoke', 'delete']) })
    .parse(req.body);
  const scope = {
    appId: req.application?.id ?? { $exists: false },
    owner: z.string().min(1).parse(req.params.id)
  };
  const account = await accounts.findOne(scope);
  if (!account) return res.status(404).json({ error: 'Account not found.' });
  if (administrator(account) || account.owner === req.account.owner)
    return res.status(403).json({ error: 'Administrator accounts are protected.' });
  if (action === 'delete') await accounts.deleteOne(scope);
  else
    await accounts.updateOne(scope, {
      $set: { version: token(), ...(action !== 'revoke' && { suspended: action === 'suspend' }) },
      $unset: { reset: 1, until: 1 }
    });
  res.json({ ok: true });
};
