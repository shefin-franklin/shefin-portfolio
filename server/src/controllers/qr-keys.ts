import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { accounts, type QrKey } from '../config/database.ts';
import { password } from '../schemas/input.ts';
import { factorClaim } from '../services/security.ts';
import { member } from '../services/tool-session.ts';
import { signal } from '../services/live.ts';
import { derive, digest, token } from '../utils/crypto.ts';

const create = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(48)
    .regex(/^[^\p{Cc}\p{Bidi_Control}]+$/u),
  member: z.string().length(64),
  scope: z.enum(['images', 'manage']),
  days: z.number().int().min(1).max(90),
  password,
  factor: z.string().trim().max(48).optional()
});
const summary = ({ id, name, scope, created, expires }: QrKey) => ({
  id,
  name,
  scope,
  created,
  expires
});

export const listKeys: RequestHandler = (req, res) => {
  const { qrKeys = [], version } = req.account;
  res.json(
    qrKeys.filter((k) => k.version === version && k.expires.getTime() > Date.now()).map(summary)
  );
};

// Only the normal portfolio sign-in can mint credentials. Key rotation and
// revocation must remain possible even if an integration is compromised.
export const issueKey: RequestHandler = async (req, res) => {
  const input = create.parse(req.body);
  const account = req.account;
  if (input.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Reload and try again.' });
  if (!account.emailVerifiedAt || account.socialOnly)
    return res.status(403).json({ error: 'Verify your email and set a password first.' });
  if (
    !timingSafeEqual(await derive(input.password, account.salt), Buffer.from(account.hash, 'hex'))
  )
    return res.status(403).json({ error: 'Check your current password.' });
  const claim = await factorClaim(account, input.factor ?? '');
  if (!claim)
    return res.status(403).json({ error: 'Enter a fresh authenticator or recovery code.' });
  const value = 'qr_' + token();
  const created = new Date();
  const { _id, version } = account;
  const key: QrKey = {
    id: token().slice(0, 32),
    name: input.name,
    scope: input.scope,
    hash: digest(value),
    version,
    created,
    expires: new Date(created.getTime() + input.days * 86400000)
  };
  // Drop invalid keys before applying the five-key limit atomically.
  await accounts.updateOne(
    { _id, version },
    { $pull: { qrKeys: { $or: [{ expires: { $lte: created } }, { version: { $ne: version } }] } } }
  );
  const change = await accounts.updateOne(
    {
      ...claim.filter,
      _id,
      emailVerifiedAt: { $type: 'date' },
      suspended: { $ne: true },
      invited: { $ne: true },
      socialOnly: { $ne: true },
      'qrKeys.4': { $exists: false }
    },
    { ...claim.update, $push: { qrKeys: key } }
  );
  if (!change.matchedCount)
    return res.status(409).json({
      error: 'Check for five active keys or a changed account. Retry with a fresh code if required.'
    });
  void signal('identity', account.owner);
  res.status(201).json({ ...summary(key), key: value });
};

export const revokeKey: RequestHandler = async (req, res) => {
  const id = z
    .string()
    .regex(/^[a-f0-9]{32}$/)
    .parse(req.params.keyId);
  const { _id, version, owner } = req.account;
  const changed = await accounts.updateOne({ _id, version }, { $pull: { qrKeys: { id } } });
  if (!changed.modifiedCount) return res.status(404).json({ error: 'Key unavailable.' });
  void signal('identity', owner);
  res.status(204).end();
};

// This middleware is restricted to the QR API router. Never let a bearer
// credential inherit account or dashboard privileges from the session cookie.
export const requireQrKey: RequestHandler = async (req, res, next) => {
  const auth = req.get('authorization')?.match(/^Bearer (qr_[a-f0-9]{64})$/i);
  const hash = auth && digest(auth[1]);
  const account =
    hash &&
    (await accounts.findOne(
      {
        'qrKeys.hash': hash,
        appId: { $exists: false },
        suspended: { $ne: true },
        invited: { $ne: true },
        emailVerifiedAt: { $type: 'date' }
      },
      { projection: { owner: 1, email: 1, version: 1, qrKeys: 1 } }
    ));
  const key =
    account &&
    account.qrKeys?.find(
      (k) => k.hash === hash && k.version === account.version && k.expires.getTime() > Date.now()
    );
  if (!account || !key)
    return res
      .status(401)
      .set('WWW-Authenticate', 'Bearer realm="qr"')
      .json({ code: 'INVALID_API_KEY', error: 'Supply a valid QR API key.' });
  res.locals.qrOwner = account.owner;
  res.locals.qrScope = key.scope;
  if (req.path.toLowerCase().startsWith('/codes') && !['GET', 'HEAD'].includes(req.method))
    res.locals.auditActor = account.email;
  next();
};
