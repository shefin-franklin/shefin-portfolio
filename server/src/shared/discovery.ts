import { profileLinks, type Portfolio } from '../portfolio-schema.ts';
import { entryTopics, type Section } from './entries.ts';

/** Keep the sitemap, RSS and AI reader index on one public revision without sending bodies. */
export function discovery(site: Portfolio, dates: Record<string, string> = {}) {
  const pages = ['/', '/blog', '/projects'].map((path) => ({ path, modified: dates[path] }));
  const now = Date.now();
  function entries(section: Section) {
    const summaries = [];
    for (const item of site[section]) {
      // Also guard the legacy response path during mixed-version deployments.
      if (!item.published || (item.publishAt && Date.parse(item.publishAt) > now)) continue;
      const path = '/' + section + '/' + item.slug;
      pages.push({ path, modified: dates[path] });
      summaries.push({
        path,
        title: item.title,
        summary: item.summary,
        date: item.date,
        topics: entryTopics(item)
      });
    }
    return summaries;
  }
  const { name, bio, degree, college } = site;
  const posts = entries('blog');
  const projects = entries('projects');
  return {
    name,
    profile: { bio, degree, college, links: profileLinks(site) },
    pages,
    posts,
    projects
  };
}
