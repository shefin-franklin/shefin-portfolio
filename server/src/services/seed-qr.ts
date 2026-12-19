import { commit, collection, load } from './portfolio-store.ts';
import { fitsPortfolio } from './portfolio-workflow.ts';
import { qrEntry, isQrProject } from '../shared/qr-project.ts';

// Upgrade only pre-existing portfolios. Never replace an edited entry, publish
// an existing draft or re-add a project deleted after this migration.
export async function seedQrProject() {
  const legacy = await collection.findOne(
    { _id: 'site', qrSeeded: { $ne: true } },
    { projection: { _id: 1 } }
  );
  if (!legacy) return;
  const state = await load();
  if (state.qrSeeded) return;
  const site = state.approved;
  if (site.projects.some(isQrProject)) {
    await collection.updateOne(
      { _id: 'site', revision: site.revision },
      { $set: { qrSeeded: true } }
    );
    return;
  }
  if (site.projects.length >= 100 || state.submissions.some((item) => item.area === 'projects')) {
    console.warn('QR project seed deferred. Check project capacity and pending submissions.');
    return;
  }
  site.projects.unshift({ ...qrEntry });
  if (!fitsPortfolio(site, state.submissions)) {
    console.warn('QR project seed deferred. Portfolio size limit reached.');
    return;
  }
  state.qrSeeded = true;
  // commit checks the revision and records the previous version for recovery.
  if (!(await commit(state)))
    console.warn('QR project seed deferred after a concurrent portfolio change.');
}
