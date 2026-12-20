import { deviceLabel } from './device.ts';
import { SignJWT, jwtVerify } from 'jose';
import type { Request, Response } from 'express';
import { accounts, sessions, type Account } from '../config/database.ts';
import { digest, token } from '../utils/crypto.ts';
import { isAdmin } from '../shared/workflow.ts';
import { teamRole, address, sessionCookie } from './identity.ts';
import { production } from '../config/env.ts';
const secret = process.env.JWT_SECRET || (production ? '' : token());
if (Buffer.byteLength(secret) < 32) throw Error('JWT_SECRET must contain at least 32 random bytes');
const key = new TextEncoder().encode(secret);
const issuer = 'shefin-api',
  audience = 'shefin-dashboard';

export const options = { httpOnly: true, sameSite: 'lax', secure: production, path: '/' } as const;
export async function endSession(req: Request) {
  const appId = req.application?.id;
  const jwt = req.cookies[sessionCookie(appId)];
  if (typeof jwt !== 'string') return;
  return sessions.findOneAndDelete(
    { _id: digest(jwt), appId: appId ?? { $exists: false } },
    { projection: { owner: 1 } }
  );
}
export async function signIn(req: Request, res: Response, account: Account, redirect?: string) {
  const cookie = sessionCookie(account.appId);
  const maxAge = 7 * 86400000;
  const jwt = await new SignJWT()
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(account.owner)
    .setJti(token())
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(key);
  // Password verification may finish after a suspension, reset or role change.
  // Keep the current cookie until we know this login still belongs to an active account.
  const { _id: email } = account;
  // Login can opt in, but an unchecked box never cancels an earlier subscription.
  const subscribe =
    !account.appId &&
    (res.locals?.newsletter === true ||
      (['/login', '/signup'].includes(req.route?.path) && req.body?.newsletter === true));
  const login = await accounts.updateOne(
    { _id: email, version: account.version, suspended: { $ne: true }, invited: { $ne: true } },
    { $set: { lastLogin: new Date(), ...(subscribe && { newsletter: true }) } }
  );
  if (!login.matchedCount) {
    if (redirect) {
      res.redirect(
        303,
        account.appId
          ? '/apps/' + account.appId + '/sign-in?social=expired'
          : '/auth/sign-in?social=expired'
      );
      return;
    }
    res.status(401).json({ error: 'Account changed. Please sign in again.' });
    return;
  }
  // A failed insertion must not sign the browser out of its previous account.
  const sessionId = digest(jwt);
  await sessions.insertOne({
    _id: sessionId,
    owner: account.owner,
    started: new Date(),
    deviceLabel: deviceLabel(req.get('user-agent')),
    email,
    ...(account.appId && { appId: account.appId }),
    version: account.version,
    expires: new Date(Date.now() + maxAge)
  });
  try {
    const previous = await endSession(req);
    if (previous && previous.owner !== account.owner) res.locals.previousOwner = previous.owner;
  } catch (error) {
    // The browser never received this session. Remove it from the devices list.
    await sessions
      .deleteOne({ _id: sessionId })
      .catch(() => console.error('Unissued session cleanup failed'));
    throw error;
  }
  res.locals.auditActor = account.email;
  res.locals.changedOwner = account.owner;
  res.cookie(cookie, jwt, { ...options, maxAge });
  if (redirect) {
    res.redirect(303, redirect);
    return;
  }
  res.json({
    ...(res.locals.nextPage && { next: res.locals.nextPage }),
    name: account.name,
    email: address(account),
    admin: isAdmin(teamRole(account)),
    teamRole: teamRole(account)
  });
}
export async function authenticate(jwt: string, appId?: string) {
  const verified = await jwtVerify(jwt, key, {
    issuer,
    audience,
    algorithms: ['HS256'],
    typ: 'JWT',
    requiredClaims: ['exp', 'iat', 'sub', 'jti']
  }).catch(() => null);
  if (!verified) return null;
  // One indexed lookup and join keeps revocation immediate without a second network round trip.
  const [account] = await sessions
    .aggregate<Account>([
      { $match: { _id: digest(jwt), expires: { $gt: new Date() } } },
      {
        $lookup: {
          from: accounts.collectionName,
          localField: 'email',
          foreignField: '_id',
          as: 'account'
        }
      },
      { $unwind: '$account' },
      {
        $match: {
          'account.owner': verified.payload.sub,
          'account.appId': appId ?? null,
          'account.suspended': { $ne: true },
          'account.invited': { $ne: true },
          $expr: { $eq: ['$account.version', '$version'] }
        }
      },
      { $replaceWith: '$account' }
    ])
    .toArray();
  return account;
}
