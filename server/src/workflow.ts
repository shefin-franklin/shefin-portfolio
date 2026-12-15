import type { Portfolio } from './portfolio-schema.ts';

export const roles = [
  'Member',
  'Blog editor',
  'Projects editor',
  'Editor',
  'Team lead',
  'Manager',
  'Admin'
] as const;
export type Role = (typeof roles)[number] | 'Owner';
export type Area = 'blog' | 'projects' | 'profile';
export const areas: Area[] = ['blog', 'projects', 'profile'];
export const isAdmin = (role: Role) => role === 'Owner' || role === 'Admin';
export function canEdit(role: Role, area: Area) {
  return (
    isAdmin(role) ||
    (area !== 'profile' &&
      (role === 'Editor' || role === (area === 'blog' ? 'Blog editor' : 'Projects editor')))
  );
}
export const reviewer = (role: Role) => role === 'Team lead' || role === 'Manager';
export type Signoff = {
  id: string;
  author: string;
  submitted: string;
  lead?: string;
  feedback?: string;
};
export type AccessRequest = Signoff & { access: (typeof roles)[number] };
export type WorkingCopy = Portfolio & {
  direct?: boolean;
  locked?: Partial<Record<'blog' | 'projects', string>>;
  conflicts?: Partial<Record<Area, string>>;
  pending?: Partial<Record<'blog' | 'projects', string[]>>;
};
export type Submission = Signoff & { area: Area; proposed: Portfolio };
export type ReviewData = {
  role: Role;
  email: string;
  approved: Portfolio;
  submissions: Submission[];
  access: (AccessRequest & { target: string })[];
  history: {
    area: Area;
    author: string;
    lead?: string;
    by: string;
    at: string;
    decision: string;
  }[];
};
export function mayReview(role: Role, email: string, request: Signoff, target?: string) {
  if (isAdmin(role)) return email !== target;
  return (
    !request.feedback &&
    email !== request.author &&
    email !== request.lead &&
    email !== target &&
    (request.lead ? role === 'Manager' : role === 'Team lead')
  );
}
// Compare relative positions among retained entries. Inserting or deleting a row
// shifts absolute indexes without changing the order of the other entries.
export function changedEntries(before: Portfolio['blog'], after: Portfolio['blog']) {
  const previous = new Map(before.map((entry) => [entry.slug, entry]));
  const current = new Set(after.map((entry) => entry.slug));
  const common = before.filter((entry) => current.has(entry.slug));
  let position = 0;
  const changed = new Set<string>();
  for (const entry of after) {
    const old = previous.get(entry.slug);
    if (!old) {
      changed.add(entry.slug);
      continue;
    }
    if (common[position].slug !== entry.slug || JSON.stringify(old) !== JSON.stringify(entry))
      changed.add(entry.slug);
    position++;
  }
  return changed;
}

export function mergeArea(live: Portfolio, proposal: Portfolio, area: Area): Portfolio {
  if (area === 'profile')
    // Only the dedicated admin switch changes availability, even for old reviews.
    return {
      ...proposal,
      maintenance: live.maintenance,
      blog: live.blog,
      projects: live.projects,
      revision: live.revision
    };
  return { ...live, [area]: proposal[area] };
}
export function visibleSite(site: Portfolio, role: Role): Portfolio {
  return {
    ...site,
    blog: role === 'Projects editor' ? [] : site.blog,
    projects: role === 'Blog editor' ? [] : site.projects
  };
}

// Shared with the account menu. The API checks application, owner and self
// restrictions separately against the signed-in account and the stored record.
export function managerCanAct(
  action: string,
  target: {
    access?: string;
    requestedAccess?: string;
    email: string;
    pendingEmail?: string;
    invited?: boolean;
  }
) {
  if (target.requestedAccess || target.access === 'Admin' || target.access === 'Manager')
    return false;
  if (action === 'resend') {
    // A manager may resend an invitation, but cannot authorize a change of address.
    return !!target.invited && (!target.pendingEmail || target.pendingEmail === target.email);
  }
  return ['verify', 'reset', 'warning'].includes(action);
}
