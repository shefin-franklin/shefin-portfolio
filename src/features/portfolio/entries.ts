import type { Entry } from '../../../server/src/shared/entries';
export {
  entryTopics,
  entryParagraphs,
  coverSeed,
  recommendCover,
  summarize,
  type Section,
  type Entry,
  type Summary
} from '../../../server/src/shared/entries';

/** Editors display future publications separately from live entries and drafts. */
export function isScheduled(entry: Entry): entry is Entry & { publishAt: string } {
  return entry.published && !!entry.publishAt && Date.parse(entry.publishAt) > Date.now();
}

// Share one formatter across every card and keep dates stable across time zones.
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
});
export function postDate(date: string) {
  return dateFormat.format(new Date(date));
}
