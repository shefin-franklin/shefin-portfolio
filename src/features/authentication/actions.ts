import { managerCanAct } from '../../../server/src/workflow';
import { responseError } from '@/lib/api-client';
import { applicationHeaders } from '@/lib/applications';

export type Member = {
  firstName?: string;
  lastName?: string;
  access?: string;
  grantedBy?: string;
  requestedAccess?: string;
  role?: string;

  id: string;
  email: string;
  name: string;
  verified: boolean;
  approvedBy?: string;
  self?: boolean;
  admin: boolean;
  suspended: boolean;
  invited: boolean;
  createdAt?: string;
  lastLogin?: string;
  sessions: number;
  pendingEmail?: string;
  expires?: string;
};
export type AccountList = {
  items: Member[];
  limited: boolean;
  more: boolean;
  total: number;
  inviteOnly: boolean;
  delivery: 'sandbox' | 'live' | 'off';
  counts: Record<'active' | 'pending' | 'suspended', number>;
};
export const labels = {
  create: 'Create account',
  edit: 'Edit details',
  message: 'Send email',
  verify: 'Verify account',
  warning: 'Send warning email',
  reset: 'Send password reset',
  resend: 'Resend setup link',
  cancel: 'Cancel email change',
  revoke: 'Sign out everywhere',
  suspend: 'Suspend account',
  restore: 'Restore access',
  delete: 'Delete account',
  registration: 'Change registration'
};
export type Action = keyof typeof labels;
export function accountActions(member: Member, limited: boolean) {
  if (member.admin || member.self) return [];
  const actions: Action[] = ['edit'];
  if (member.verified && !member.invited) actions.push('message', 'warning');
  if (
    !member.verified &&
    !member.suspended &&
    (!member.pendingEmail || member.pendingEmail === member.email)
  )
    actions.push('verify');
  if (!member.suspended) {
    if (member.invited || member.pendingEmail) actions.push('resend');
    if (!member.invited && member.pendingEmail) actions.push('cancel');
    if (!member.invited) actions.push('reset');
    if (member.sessions) actions.push('revoke');
  }
  actions.push(member.suspended ? 'restore' : 'suspend', 'delete');
  return limited ? actions.filter((action) => managerCanAct(action, member)) : actions;
}

export type Intent = { action: Action; member?: Member };
export const displayDate = (value?: string) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
      })
    : '—';

export async function perform({
  action,
  member,
  fields,
  appId
}: { fields: Record<string, string | boolean>; appId: string } & Intent) {
  const headers = applicationHeaders();
  if (headers['X-Application-Id'] !== appId)
    throw Error('Application changed. Refresh before continuing.');
  const registration = action === 'registration';
  const path = registration
    ? 'registration'
    : member
      ? 'accounts/' + encodeURIComponent(member.id)
      : 'accounts';
  const response = await fetch('/api/admin/' + path, {
    method: registration ? 'PATCH' : 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...fields,
      action,
      expectedEmail: member?.email,
      expectedAccess: member ? (member.access ?? 'Member') : undefined
    })
  });
  if (!response.ok) throw await responseError(response, 'Could not complete the request.');
  const result = await response.json().catch(() => null);
  if (!result?.ok) throw Error(result?.error ?? 'Could not complete the request. Please retry.');
  return !!result.emailed || ['reset', 'warning', 'message', 'resend'].includes(action);
}
