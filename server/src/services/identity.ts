import type { Account } from '../config/database.ts';
import { production } from '../config/env.ts';

const admins = new Set(
  (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
);

// Existing portfolio accounts retain their original email keys and session cookies.
export function accountKey(email: string, appId?: string) {
  return appId ? appId + ':' + email : email;
}
export function address(account: Pick<Account, '_id' | 'appId'>) {
  const { _id, appId } = account;
  return appId ? _id.slice(appId.length + 1) : _id;
}
export function administrator(account: Pick<Account, '_id' | 'appId' | 'emailVerifiedAt'>) {
  return !account.appId && !!account.emailVerifiedAt && admins.has(address(account).toLowerCase());
}
export function sessionCookie(appId?: string) {
  return (production ? '__Host-' : '') + (appId ? 'app-' + appId : 'dashboard');
}
