import type { Section, Summary } from '#shared/entries';

export const sortOptions = ['default', 'title', 'shortest', 'newest', 'oldest', 'longest'] as const;
export const scopes = ['all', 'quick', 'long', 'demo', 'github'] as const;
type Filters = {
  scope?: (typeof scopes)[number];
  q: string;
  tag: string;
  saved: string;
  sort: (typeof sortOptions)[number];
};

// Always start from the current public cards. A stale bookmark cannot restore
// a withdrawn post, and a stale topic cannot hide the entire collection.
export function filterEntries(
  section: Section,
  items: Summary[],
  paths: Set<string>,
  { q, tag, saved, sort, scope }: Filters
) {
  const topics = [...new Set(items.flatMap((item) => item.topics))];
  const activeTag = topics.includes(tag) ? tag : '';
  const query = q.trim().toLowerCase();
  const words = query ? query.split(/\s+/) : [];
  const savedOnly = saved === '1';
  const savedItems = items.filter((item) => paths.has('/' + section + '/' + item.slug));
  const results = (savedOnly ? savedItems : items).filter((item) => {
    if (activeTag && !item.topics.includes(activeTag)) return false;
    if (section === 'blog') {
      if (scope === 'quick' && item.minutes > 5) return false;
      if (scope === 'long' && item.minutes <= 5) return false;
    } else {
      if (scope === 'demo' && !item.hasDemo) return false;
      if (scope === 'github' && !item.hasSource) return false;
    }
    if (!words.length) return true;
    const text = [item.title, item.slug, item.summary, ...item.topics].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
  if (sort === 'title') results.sort((a, b) => a.title.localeCompare(b.title, 'en'));
  if (sort === 'shortest' && section === 'blog') results.sort((a, b) => a.minutes - b.minutes);
  if (sort === 'newest') results.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  if (sort === 'oldest')
    results.sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'));
  if (sort === 'longest' && section === 'blog') results.sort((a, b) => b.minutes - a.minutes);
  return { results, topics, activeTag, savedOnly, savedCount: savedItems.length };
}
