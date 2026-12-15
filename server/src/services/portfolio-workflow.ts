import type { Portfolio } from '../portfolio-schema.ts';
import {
  canEdit,
  changedEntries,
  isAdmin,
  mergeArea,
  visibleSite,
  type Role,
  type WorkingCopy,
  type Submission
} from '../workflow.ts';
import { maintenanceAt, type State } from './portfolio-store.ts';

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
  const maintenance = maintenanceAt(data.approved.maintenance, data.window);
  if (isAdmin(role))
    return {
      ...data.approved,
      maintenance,
      direct: true,
      conflicts: Object.fromEntries(data.submissions.map((s) => [s.area, s.id]))
    };
  const site = working(data, role);
  const locked: WorkingCopy['locked'] = {};
  const pending: WorkingCopy['pending'] = {};
  const conflicts: WorkingCopy['conflicts'] = {};
  for (const area of ['blog', 'projects'] as const) {
    const submission = data.submissions.find((s) => s.area === area);
    if (!canEdit(role, area) || !submission) continue;
    // Review IDs rotate on every decision, even if the content is unchanged.
    conflicts[area] = submission.id;
    if (submission.author !== email) locked[area] = submission.author;
    // Order determines which entries appear on the homepage. A move also needs review.
    pending[area] = [...changedEntries(data.approved[area], site[area])];
  }
  return { ...site, maintenance, pending, locked, conflicts };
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
