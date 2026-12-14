import { roles, type Role } from '../workflow.ts';
import type { Account } from '../config/database.ts';
import { production } from '../config/env.ts';

const admins = new Set(
  (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
);

// Verification challenges use application-specific keys.
export function accountKey(email: string, appId?: string) {
  return appId ? appId + ':' + email : email;
}
export function address(account: Pick<Account, 'email'>) {
  return account.email;
}
export function reserved(email: string, appId?: string) {
  return !appId && admins.has(email.toLowerCase());
}
export function administrator(account: Pick<Account, 'email' | 'appId' | 'emailVerifiedAt'>) {
  return !!account.emailVerifiedAt && reserved(account.email, account.appId);
}
export function sessionCookie(appId?: string) {
  return (production ? '__Host-' : '') + (appId ? 'app-' + appId : 'dashboard');
}

export function teamRole(account: Account): Role {
  if (account.appId || account.invited || account.suspended || !account.emailVerifiedAt)
    return 'Member';
  if (administrator(account)) return 'Owner';
  return roles.find((role) => role === account.access) ?? 'Member';
}
