import type { Portfolio } from './portfolio-schema.ts';

export const roles = ['User', 'Admin'] as const;
export type Role = (typeof roles)[number];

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
