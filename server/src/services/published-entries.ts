import type { Entry } from '../shared/entries.ts';

// Saved posts and restored snapshots can still point to the former frontend
// root. Rewrite only this repository's main branch in the public projection.
const previousRoot =
  /^(https:\/\/github\.com\/shefin-franklin\/shefin-portfolio\/(?:blob|tree)\/main\/)src\//;

export function publishedEntries(entries: Entry[], now: number) {
  return entries
    .filter((item) => item.published && (!item.publishAt || Date.parse(item.publishAt) <= now))
    .map((entry) => {
      const url = entry.url.replace(previousRoot, '$1client/src/');
      return url === entry.url ? entry : { ...entry, url };
    });
}
