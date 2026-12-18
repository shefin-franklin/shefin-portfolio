import type { Portfolio } from '../portfolio-schema.ts';

/** Build the sitemap and feed from a single filtered revision without sending article bodies. */
export function discovery(site: Portfolio, dates: Record<string, string> = {}) {
  const pages = ['/', '/blog', '/projects'].map((path) => ({ path, modified: dates[path] }));
  const posts = [];
  for (const section of ['blog', 'projects'] as const) {
    for (const item of site[section]) {
      // Also guard the legacy response path during mixed-version deployments.
      if (!item.published || (item.publishAt && Date.parse(item.publishAt) > Date.now())) continue;
      const path = '/' + section + '/' + item.slug;
      pages.push({ path, modified: dates[path] });
      if (section === 'blog')
        posts.push({ path, title: item.title, summary: item.summary, date: item.date });
    }
  }
  return { name: site.name, pages, posts };
}
