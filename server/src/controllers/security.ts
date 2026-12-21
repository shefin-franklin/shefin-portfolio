import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { accounts, sessions } from '../models/account.ts';
import { deviceLabel } from '../services/device.ts';
import { sessionCookie } from '../services/identity.ts';
import {
  base32,
  factorConfigured,
  factorClaim,
  matchFactor,
  sealFactor
} from '../services/security.ts';
import { options, signIn } from '../services/session.ts';
import { derive, digest, token } from '../utils/crypto.ts';

export const configureFactor: RequestHandler = async (req, res) => {
  if (!factorConfigured) {
    res.locals.incidentCode = 'FACTOR_KEY_UNAVAILABLE';
    return res.status(503).json({ error: 'Authenticator settings are temporarily unavailable.' });
  }
  const { action, password, code, challenge } = z
    .object({
      action: z.enum(['start', 'enable', 'disable', 'regenerate']),
      password: z.string().max(128),
      code: z.string().trim().max(48).default(''),
      challenge: z.string().max(2048).default('')
    })
    .parse(req.body);
  const account = req.account;
  const { _id } = account;
  if (account.socialOnly)
    return res.status(409).json({ error: 'Set a password before configuring an authenticator.' });
  if (!timingSafeEqual(await derive(password, account.salt), Buffer.from(account.hash, 'hex')))
    return res.status(403).json({ error: 'Check your current password.' });
  const version = token();
  const filter = { _id, version: account.version };
  const clearReset = { reset: 1, until: 1, resetRequest: 1 } as const;
  if (action === 'disable') {
    // Check the factor in the removal write. A stale account must not spend
    // a recovery code if disabling the factor fails.
    const claim = account.factor && (await factorClaim(account, code));
    if (!claim)
      return res.status(403).json({ error: 'Enter a fresh authenticator or recovery code.' });
    if (
      !(
        await accounts.updateOne(
          { ...filter, ...claim.filter },
          {
            $unset: { factor: 1, ...clearReset },
            $set: { version }
          }
        )
      ).matchedCount
    )
      return res.status(409).json({ error: 'Account changed. Sign in again.' });
    return signIn(req, res, { ...account, version });
  }
  if (action === 'start') {
    if (account.factor)
      return res.status(409).json({ error: 'Two-factor authentication is already enabled.' });
    const secret = randomBytes(20);
    return res.json({
      secret: base32(secret),
      challenge: await sealFactor(account, secret, true)
    });
  }
  const replacing = action === 'regenerate';
  if (replacing !== !!account.factor)
    return res.status(409).json({ error: 'Authenticator settings changed. Reload and try again.' });
  // A replacement requires a fresh authenticator code. Keep the original
  // secret and advance its replay counter in the same write as the new codes.
  const proof = await matchFactor(account, account.factor?.secret ?? challenge, code, !replacing);
  if (!proof)
    return res.status(400).json({
      error: replacing
        ? 'Enter a fresh authenticator code.'
        : 'Check the code or restart setup after ten minutes.'
    });
  const recovery = Array.from({ length: 6 }, () => randomBytes(10).toString('hex'));
  const factor = {
    secret: account.factor?.secret ?? (await sealFactor(account, proof.secret)),
    last: proof.counter,
    recovery: recovery.map(digest)
  };
  const result = await accounts.updateOne(
    {
      ...filter,
      ...(replacing ? { 'factor.last': { $lt: proof.counter } } : { factor: { $exists: false } })
    },
    { $set: { factor, version }, $unset: clearReset }
  );
  if (!result.matchedCount)
    return res
      .status(409)
      .json({ error: 'Account changed or code already used. Try a fresh code.' });
  // The version change already invalidated every session. Cleanup failures
  // must not prevent the user receiving the only copy of their recovery codes.
  res.clearCookie(sessionCookie(account.appId), options);
  void sessions
    .deleteMany({ email: _id, version: account.version })
    .catch(() => console.warn('Expired session cleanup deferred to TTL.'));
  res.json({ recovery });
};
export const devices: RequestHandler = async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const current = digest(req.cookies[sessionCookie(req.application?.id)]);
  const { _id } = req.account;
  const filter = { email: _id, version: req.account.version, expires: { $gt: new Date() } };
  if (req.method === 'DELETE') {
    if (req.params.id === 'others') {
      await sessions.deleteMany({ ...filter, _id: { $ne: current } });
      return res.json({ ok: true });
    }
    const id = z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .parse(req.params.id);
    if (id === current) return res.status(400).json({ error: 'Use Sign out for this session.' });
    await sessions.deleteOne({ ...filter, _id: id });
    return res.json({ ok: true });
  }
  // Only the requesting browser can supply details missing from an older session.
  const currentLabel = deviceLabel(req.get('user-agent'));
  const rows = await sessions.find(filter).sort({ expires: -1 }).toArray();
  const active = rows.find(({ _id }) => _id === current);
  if (active && !active.deviceLabel && currentLabel) {
    await sessions.updateOne(
      { ...filter, _id: current },
      { $set: { deviceLabel: currentLabel }, $unset: { device: 1 } }
    );
    active.deviceLabel = currentLabel;
  }
  res.json({
    enabled: !!req.account.factor,
    socialOnly: !!req.account.socialOnly,
    recoveryRemaining: req.account.factor?.recovery.length ?? 0,
    configured: factorConfigured,
    sessions: rows.map(({ _id, device, deviceLabel: label, expires, started }) => ({
      id: _id,
      current: _id === current,
      device: label ?? deviceLabel(device ?? undefined),
      expires,
      started
    }))
  });
};
