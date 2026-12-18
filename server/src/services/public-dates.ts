import { isDeepStrictEqual } from 'node:util';
import type { Portfolio } from '../portfolio-schema.ts';

export type PageDates = Record<string, string>;

/**
 * Store modification times alongside the revision, outside the editable document.
 * Unknown dates stay absent. Only publication, removal or a meaningful edit changes
 * the corresponding public URLs. A scheduler commit clears publishAt when due.
 */
export function publicDates(before: Portfolio, after: Portfolio, previous: PageDates, now: Date) {
  const dates: PageDates = {};
  const stamp = now.toISOString();
  function retain(path: string, changed: boolean) {
    if (changed) dates[path] = stamp;
    else if (previous[path]) dates[path] = previous[path];
  }
  // Every page includes the public author graph and profile links.
  const profileChanged =
    before.name !== after.name ||
    before.bio !== after.bio ||
    before.college !== after.college ||
    before.github !== after.github ||
    before.linkedin !== after.linkedin ||
    !isDeepStrictEqual(before.socialLinks, after.socialLinks);
  let homeChanged =
    profileChanged ||
    before.degree !== after.degree ||
    before.contact !== after.contact ||
    before.contactUrl !== after.contactUrl;
  for (const section of ['blog', 'projects'] as const) {
    const old = before[section].filter((entry) => entry.published && !entry.publishAt);
    const live = after[section].filter((entry) => entry.published && !entry.publishAt);
    const bySlug = new Map(old.map((entry) => [entry.slug, entry]));
    const path = '/' + section;
    retain(path, profileChanged || !isDeepStrictEqual(old, live));
    if (!isDeepStrictEqual(old.slice(0, 3), live.slice(0, 3))) homeChanged = true;
    for (const entry of live) {
      retain(
        path + '/' + entry.slug,
        profileChanged || !isDeepStrictEqual(bySlug.get(entry.slug), entry)
      );
    }
  }
  retain('/', homeChanged);
  return dates;
}
