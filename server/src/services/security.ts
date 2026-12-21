import { deviceLabel } from './device.ts';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { EncryptJWT, jwtDecrypt } from 'jose';
import { z } from 'zod';
import type { RequestHandler } from 'express';
import type { Filter, UpdateFilter } from 'mongodb';
import { accounts, sessions, type Account } from '../config/database.ts';
import { derive, digest, token } from '../utils/crypto.ts';
import { sessionCookie } from './identity.ts';
import { options, signIn } from './session.ts';

// A separate derived key keeps authenticator secrets encrypted at rest.
const key = process.env.JWT_SECRET && Buffer.from(digest('totp:' + process.env.JWT_SECRET), 'hex');
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(bytes: Buffer) {
  const bits = [...bytes].map((n) => n.toString(2).padStart(8, '0')).join('');
  return bits
    .match(/.{5}/g)!
    .map((chunk) => alphabet[parseInt(chunk, 2)])
    .join('');
}
export function totp(secret: Buffer, counter: number) {
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac('sha1', secret).update(bytes).digest();
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
async function match(account: Account, sealed: string, code: string, setup = false) {
  if (!key || !/^\d{6}$/.test(code)) return null;
  const result = await jwtDecrypt(sealed, key, { subject: account.owner }).catch(() => null);
  if (setup && result?.payload.version !== account.version) return null;
  if (!result || typeof result.payload.secret !== 'string') return null;
  const secret = Buffer.from(result.payload.secret, 'hex');
  const now = Math.floor(Date.now() / 30000);
  const counter = [now, now - 1, now + 1].find((n) =>
    timingSafeEqual(Buffer.from(totp(secret, n)), Buffer.from(code))
  );
  return counter === undefined ? null : { secret, counter };
}
// Keep the one-time factor and the operation it authorizes in the same
// conditional write. A failed operation must leave the factor available.
export async function factorClaim(
  account: Account,
  code: string
): Promise<{
  filter: Filter<Account>;
  update: UpdateFilter<Account>;
} | null> {
  const filter = { owner: account.owner, version: account.version };
  if (!account.factor) return { filter: { ...filter, factor: { $exists: false } }, update: {} };
  const proof = await match(account, account.factor.secret, code);
  if (proof) {
    if (proof.counter <= account.factor.last) return null;
    return {
      filter: { ...filter, 'factor.last': { $lt: proof.counter } },
      update: { $set: { 'factor.last': proof.counter } }
    };
  }
  const hash = digest(code);
  if (!account.factor.recovery.includes(hash)) return null;
  return {
    filter: { ...filter, 'factor.recovery': hash },
    update: { $pull: { 'factor.recovery': hash } }
  };
}

export async function checkFactor(account: Account, code: string) {
  if (!account.factor) return true;
  const claim = await factorClaim(account, code);
  if (!claim) return false;
  return !!(await accounts.updateOne(claim.filter, claim.update)).matchedCount;
}

export const configureFactor: RequestHandler = async (req, res) => {
  if (!key) {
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
  const seal = (secret: Buffer, setup = false) =>
    new EncryptJWT({ secret: secret.toString('hex'), ...(setup && { version: account.version }) })
      .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
      .setSubject(account.owner);
  const version = token();
  const filter = { _id, version: account.version };
  const clearReset = { reset: 1, until: 1, resetRequest: 1 } as const;
  if (action === 'disable') {
    if (!account.factor || !(await checkFactor(account, code)))
      return res.status(403).json({ error: 'Enter a fresh authenticator or recovery code.' });
    if (
      !(
        await accounts.updateOne(filter, {
          $unset: { factor: 1, ...clearReset },
          $set: { version }
        })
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
      challenge: await seal(secret, true).setExpirationTime('10m').encrypt(key)
    });
  }
  const replacing = action === 'regenerate';
  if (replacing !== !!account.factor)
    return res.status(409).json({ error: 'Authenticator settings changed. Reload and try again.' });
  // A replacement requires a fresh authenticator code. Keep the original
  // secret and advance its replay counter in the same write as the new codes.
  const proof = await match(account, account.factor?.secret ?? challenge, code, !replacing);
  if (!proof)
    return res.status(400).json({
      error: replacing
        ? 'Enter a fresh authenticator code.'
        : 'Check the code or restart setup after ten minutes.'
    });
  const recovery = Array.from({ length: 6 }, () => randomBytes(10).toString('hex'));
  const factor = {
    secret: account.factor?.secret ?? (await seal(proof.secret).encrypt(key)),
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
    configured: !!key,
    sessions: rows.map(({ _id, device, deviceLabel: label, expires, started }) => ({
      id: _id,
      current: _id === current,
      device: label ?? deviceLabel(device ?? undefined),
      expires,
      started
    }))
  });
};
