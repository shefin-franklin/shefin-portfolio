import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import { accounts, accessSettings, sessions } from '../config/database.ts';
import { accountScope, teamRole, assignedRole } from '../services/identity.ts';
import { canManageAccount } from '../shared/workflow.ts';
import { mailtrapConfig } from '../services/mailtrap.ts';

const mail = mailtrapConfig(process.env);
const settingsKey = (req: Request) => req.application?.id ?? 'portfolio';
export const changeRegistration: RequestHandler = async (req, res) => {
  const inviteOnly = z.boolean().parse(req.body?.inviteOnly);
  await accessSettings.updateOne(
    { _id: settingsKey(req) },
    { $set: { inviteOnly } },
    { upsert: true }
  );
  res.json({ ok: true });
};

export const listAccounts: RequestHandler = async (req, res) => {
  const { q, page, status, pageSize, order } = z
    .object({
      q: z.string().trim().max(254).default(''),
      order: z.enum(['asc', 'desc']).default('asc'),
      pageSize: z.coerce.number().int().min(1).max(50).default(25),
      page: z.coerce.number().int().min(1).max(100000).default(1),
      status: z.enum(['all', 'active', 'pending', 'suspended']).default('all')
    })
    .parse(req.query);
  const search = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const filters = {
    all: {},
    active: { suspended: { $ne: true }, invited: { $ne: true } },
    pending: { suspended: { $ne: true }, invited: true },
    suspended: { suspended: true }
  };
  // Status tabs keep the current search, so their counts must use it too.
  const matching = {
    ...accountScope(req),
    ...(q && { $or: [{ name: search }, { email: search }, { 'setup.email': search }] })
  };
  const where = { ...matching, ...filters[status] };
  const [rows, settings, active, pending, suspended] = await Promise.all([
    accounts
      .find(where, {
        projection: {
          email: 1,
          name: 1,
          firstName: 1,
          lastName: 1,
          phone: 1,
          grantedBy: 1,
          access: 1,
          owner: 1,
          appId: 1,
          emailVerifiedAt: 1,
          approval: 1,
          suspended: 1,
          invited: 1,
          createdAt: 1,
          lastLogin: 1,
          'setup.email': 1,
          'setup.until': 1,
          version: 1
        }
      })
      .sort({ name: order === 'desc' ? -1 : 1, _id: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize + 1)
      .toArray(),
    accessSettings.findOne({ _id: settingsKey(req) }),
    ...(['active', 'pending', 'suspended'] as const).map((key) =>
      accounts.countDocuments({ ...matching, ...filters[key] })
    )
  ]);
  // The session email field stores the immutable account ID, even after an address change.
  const counts = await sessions
    .aggregate<{ _id: { email: string; version: string }; count: number }>([
      {
        $match: {
          ...accountScope(req),
          version: { $in: rows.map((row) => row.version) },
          expires: { $gt: new Date() }
        }
      },
      { $group: { _id: { email: '$email', version: '$version' }, count: { $sum: 1 } } }
    ])
    .toArray();
  const online = new Map(
    counts.map(({ _id, count }) => [JSON.stringify([_id.email, _id.version]), count])
  );
  const actor = teamRole(req.account);
  res.json({
    canAssignRoles: !req.application && actor === 'Owner',
    total: { all: active + pending + suspended, active, pending, suspended }[status],
    more: rows.length > pageSize,
    counts: { active, pending, suspended },
    inviteOnly: !!settings?.inviteOnly,
    delivery: !mail ? 'off' : mail.sandbox ? 'sandbox' : 'live',
    items: rows.slice(0, pageSize).map(({ _id, ...a }) => ({
      id: a.owner,
      name: a.name,
      firstName: a.firstName,
      lastName: a.lastName,
      phone: a.phone,
      grantedBy: assignedRole(a) === 'Admin' ? a.grantedBy : undefined,
      access: assignedRole(a),
      email: a.email,
      verified: !!a.emailVerifiedAt || !!a.approval,
      approvedBy: a.approval?.by,
      self: a.owner === req.account.owner,
      protected: !canManageAccount(actor, assignedRole(a)),
      suspended: !!a.suspended,
      invited: !!a.invited,
      createdAt: a.createdAt,
      lastLogin: a.lastLogin,
      sessions: online.get(JSON.stringify([_id, a.version])) ?? 0,
      pendingEmail: a.setup?.email,
      expires: a.setup?.until
    }))
  });
};
