import type { Portfolio } from '../shared/portfolio-schema.ts';
import { mergeArea, type WorkingCopy, type Submission } from '../shared/workflow.ts';
import { maintenanceAt, type State } from './portfolio-store.ts';

export function editorView(data: State): WorkingCopy {
  return {
    ...data.approved,
    maintenance: maintenanceAt(data.approved.maintenance, data.window),
    conflicts: Object.fromEntries(data.submissions.map((s) => [s.area, s.id]))
  };
}

const bytes = (value: Portfolio) => Buffer.byteLength(JSON.stringify(value));

// Earlier submissions can be recovered in any order. Reserve room for each
// growing section without assuming another submission will delete content.
export function fitsPortfolio(next: Portfolio, pending: Submission[]) {
  const base = bytes(next);
  let largest = base;
  for (const other of pending) {
    largest += Math.max(0, bytes(mergeArea(next, other.proposed, other.area)) - base);
  }
  // Leave room for the revision and supersede token on the next PUT.
  return largest <= 1024 * 1024 - 256;
}
