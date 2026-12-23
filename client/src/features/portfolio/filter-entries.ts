import type { Section, Summary } from '#shared/entries';

export const sortOptions = ['default', 'title', 'shortest', 'newest'] as const;
type Filters = { q: string; tag: string; saved: string; sort: (typeof sortOptions)[number] };

// Always start from the current public cards. A stale bookmark cannot restore
// a withdrawn post, and a stale topic cannot hide the entire collection.
export function filterEntries(
  section: Section,
  items: Summary[],
  paths: Set<string>,
  { q, tag, saved, sort }: Filters
) {
  const topics = [...new Set(items.flatMap((item) => item.topics))];
  const activeTag = topics.includes(tag) ? tag : '';
  const query = q.trim().toLowerCase();
  const words = query ? query.split(/\s+/) : [];
  const savedOnly = saved === '1';
  const savedItems = items.filter((item) => paths.has('/' + section + '/' + item.slug));
  const results = (savedOnly ? savedItems : items).filter((item) => {
    if (activeTag && !item.topics.includes(activeTag)) return false;
    if (!words.length) return true;
    const text = [item.title, item.summary, ...item.topics].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
  if (sort === 'title') results.sort((a, b) => a.title.localeCompare(b.title, 'en'));
  if (sort === 'shortest' && section === 'blog') results.sort((a, b) => a.minutes - b.minutes);
  if (sort === 'newest') results.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  return { results, topics, activeTag, savedOnly, savedCount: savedItems.length };
}
