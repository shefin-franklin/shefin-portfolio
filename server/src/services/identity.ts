import type { Request } from 'express';
import { token } from '../utils/crypto.ts';
import type { AssignableRole, Role } from '../shared/workflow.ts';
import type { Account } from '../config/database.ts';
import { production } from '../config/env.ts';

const ownerEmails = new Set(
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
  return !appId && ownerEmails.has(email.toLowerCase());
}
export function sessionCookie(appId?: string) {
  return (production ? '__Host-' : '') + (appId ? 'app-' + appId : 'dashboard');
}

// Only explicit portfolio admin grants and configured addresses confer privileges.
// All retired or unknown values are ordinary users, including on existing sessions.
export function assignedRole(account: Pick<Account, 'appId' | 'email' | 'access'>): Role {
  if (account.appId) return 'User';
  if (reserved(account.email)) return 'Owner';
  return account.access === 'Admin' ? 'Admin' : 'User';
}
export function teamRole(account: Account): Role {
  return account.invited || account.suspended || !account.emailVerifiedAt
    ? 'User'
    : assignedRole(account);
}

export function roleChange(access: AssignableRole, grantedBy: string) {
  return {
    $set: { version: token(), ...(access === 'Admin' && { access, grantedBy }) },
    $unset: {
      accessRequest: 1,
      resetRequest: 1,
      reset: 1,
      until: 1,
      ...(access === 'User' && ({ access: 1, grantedBy: 1 } as const))
    }
  } as const;
}

// Portfolio accounts predate application IDs and have no appId field.
export const accountScope = (req: Request) => ({
  appId: req.application?.id ?? { $exists: false }
});
