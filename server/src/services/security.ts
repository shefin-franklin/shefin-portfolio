import { createHmac, timingSafeEqual } from 'node:crypto';
import { EncryptJWT, jwtDecrypt } from 'jose';
import type { Filter, UpdateFilter } from 'mongodb';
import { accounts, type Account } from '../models/account.ts';
import { digest } from '../utils/crypto.ts';

// A separate derived key keeps authenticator secrets encrypted at rest.
const key = process.env.JWT_SECRET && Buffer.from(digest('totp:' + process.env.JWT_SECRET), 'hex');
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes: Buffer) {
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
export async function matchFactor(account: Account, sealed: string, code: string, setup = false) {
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
  const proof = await matchFactor(account, account.factor.secret, code);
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

export const factorConfigured = !!key;

// Only an enrollment challenge expires and is bound to this account version.
export function sealFactor(account: Account, secret: Buffer, setup = false) {
  if (!key) throw Error('Authenticator unavailable');
  const jwt = new EncryptJWT({
    secret: secret.toString('hex'),
    ...(setup && { version: account.version })
  })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setSubject(account.owner);
  if (setup) jwt.setExpirationTime('10m');
  return jwt.encrypt(key);
}
