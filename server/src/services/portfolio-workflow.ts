import { isDeepStrictEqual } from 'node:util';
import type { Portfolio } from '../portfolio-schema.ts';
import {
  canEdit,
  isAdmin,
  mergeArea,
  visibleSite,
  type Role,
  type WorkingCopy,
  type Submission
} from '../workflow.ts';
import type { State } from './portfolio-store.ts';

export function working(data: State, role: Role) {
  return visibleSite(
    data.submissions.reduce(
      (site, request) => mergeArea(site, request.proposed, request.area),
      data.approved
    ),
    role
  );
}
export function editorView(data: State, role: Role, email: string): WorkingCopy {
  if (isAdmin(role))
    return {
      ...data.approved,
      direct: true,
      conflicts: Object.fromEntries(data.submissions.map((s) => [s.area, s.id]))
    };
  const site = working(data, role);
  const locked: WorkingCopy['locked'] = {};
  const pending: WorkingCopy['pending'] = {};
  for (const area of ['blog', 'projects'] as const) {
    const submission = data.submissions.find((s) => s.area === area);
    if (!canEdit(role, area) || !submission) continue;
    if (submission.author !== email) locked[area] = submission.author;
    // Order determines which entries appear on the homepage. A move also needs review.
    const previous = data.approved[area];
    pending[area] = site[area]
      .filter((entry, index) => !isDeepStrictEqual(entry, previous[index]))
      .map((entry) => entry.slug);
  }
  return { ...site, pending, locked };
}

const bytes = (value: Portfolio) => Buffer.byteLength(JSON.stringify(value));

// Independent reviews may be approved in any order. Reserve space for each
// growing section without counting on another reviewer accepting a deletion.
export function fitsPortfolio(next: Portfolio, pending: Submission[]) {
  const base = bytes(next);
  let largest = base;
  for (const other of pending) {
    largest += Math.max(0, bytes(mergeArea(next, other.proposed, other.area)) - base);
  }
  // Leave room for the revision and supersede token on the next PUT.
  return largest <= 1024 * 1024 - 256;
}
