import { splitEntry, csvEntry } from '../shared/data-projects.ts';
import { gradeEntry, isGradeProject } from '../shared/grade-project.ts';
import { commit, collection, load } from './portfolio-store.ts';
import { fitsPortfolio } from './portfolio-workflow.ts';
import { bioEntry, isBioProject } from '../shared/bio-project.ts';
import { shortenerEntry, isShortener } from '../shared/shortener-project.ts';
import { qrEntry, isQrProject } from '../shared/qr-project.ts';

// Upgrade only pre-existing portfolios. Never replace an edited entry, publish
// an existing draft or re-add a project deleted after this migration.
export const seedGradeProject = () => seedProject('gradeSeeded', gradeEntry, isGradeProject);
export const seedBioProject = () => seedProject('bioSeeded', bioEntry, isBioProject);
export const seedQrProject = () => seedProject('qrSeeded', qrEntry, isQrProject);
export const seedShortener = () => seedProject('shortenerSeeded', shortenerEntry, isShortener);
export async function seedDataProjects() {
  for (const [key, entry] of [
    ['csvSeeded', csvEntry],
    ['splitSeeded', splitEntry]
  ] as const) {
    await seedProject(
      key,
      entry,
      (item) => item.slug === entry.slug || item.demo?.replace(/\/$/, '') === entry.demo
    );
  }
}
async function seedProject(
  marker:
    | 'splitSeeded'
    | 'csvSeeded'
    | 'gradeSeeded'
    | 'bioSeeded'
    | 'qrSeeded'
    | 'shortenerSeeded',
  entry: typeof qrEntry,
  matches: typeof isQrProject
) {
  const legacy = await collection.findOne(
    { _id: 'site', [marker]: { $ne: true } },
    { projection: { _id: 1 } }
  );
  if (!legacy) return;
  const state = await load();
  if (state[marker]) return;
  const site = state.approved;
  if (site.projects.some(matches)) {
    await collection.updateOne(
      { _id: 'site', revision: site.revision },
      { $set: { [marker]: true } }
    );
    return;
  }
  if (site.projects.length >= 100 || state.submissions.some((item) => item.area === 'projects')) {
    console.warn(
      entry.title + ' project seed deferred. Check project capacity and pending submissions.'
    );
    return;
  }
  site.projects.unshift({ ...entry });
  if (!fitsPortfolio(site, state.submissions)) {
    console.warn(entry.title + ' project seed deferred. Portfolio size limit reached.');
    return;
  }
  state[marker] = true;
  // commit checks the revision and records the previous version for recovery.
  if (!(await commit(state)))
    console.warn(entry.title + ' project seed deferred after a concurrent portfolio change.');
}
