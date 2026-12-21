import type { Portfolio } from './portfolio-schema.ts';

// Owner is configured on the server and cannot be assigned through account forms.
export const assignableRoles = ['User', 'Admin'] as const;
export type AssignableRole = (typeof assignableRoles)[number];
export type Role = AssignableRole | 'Owner';
export function isAdmin(role: string | null) {
  return role === 'Admin' || role === 'Owner';
}
export function canManageAccount(actor: Role, target: Role) {
  return target === 'User' ? isAdmin(actor) : actor === 'Owner' && target === 'Admin';
}

export const areas = ['blog', 'projects', 'profile'] as const;
export type Area = (typeof areas)[number];
export type WorkingCopy = Portfolio & { conflicts?: Partial<Record<Area, string>> };

// Old proposals remain private until an admin explicitly applies or discards them.
export type Submission = {
  id: string;
  author: string;
  submitted: string;
  feedback?: string;
  area: Area;
  proposed: Portfolio;
};
export type ReviewData = {
  approved: Portfolio;
  submissions: Submission[];
  history: {
    area: Area;
    author: string;
    by: string;
    at: string;
    decision: string;
  }[];
};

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
    // Content edits and old reviews must preserve live settings.
    return {
      ...proposal,
      maintenance: live.maintenance,
      support: live.support,
      christmas: live.christmas,
      blog: live.blog,
      projects: live.projects,
      revision: live.revision
    };
  return { ...live, [area]: proposal[area] };
}
