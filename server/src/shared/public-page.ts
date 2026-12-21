import { profileLinks, type Portfolio } from './portfolio-schema.ts';
import { summarize, type Section } from './entries.ts';

export type PublicView = 'home' | Section;
export type PublicPage = ReturnType<typeof publicPage>;

/**
 * Build the same small, explicit payload for initial HTML and subsequent live updates.
 * The input has already passed publication and scheduling checks. Never spread an
 * editable document into the response. In particular, a closed site sends no copy.
 */
export function publicPage(site: Portfolio, view: PublicView, slug?: string, modified?: string) {
  const { revision, name, github, bio, college, degree, contact, contactUrl } = site;
  if (site.maintenance) return { kind: 'maintenance' as const, revision };
  const profile = {
    support: site.support,
    christmas: site.christmas,
    name,
    github,
    bio,
    college,
    degree,
    contact,
    contactUrl,
    links: profileLinks(site),
    otherLinks: profileLinks(site, contactUrl)
  };
  if (view === 'home')
    return {
      kind: 'home' as const,
      revision,
      modified,
      profile,
      blog: site.blog.slice(0, 3).map(summarize),
      projects: site.projects.slice(0, 3).map(summarize)
    };
  const entries = site[view];
  if (!slug)
    return {
      kind: 'list' as const,
      revision,
      modified,
      profile,
      section: view,
      items: entries.map(summarize)
    };
  const index = entries.findIndex((entry) => entry.slug === slug);
  if (index === -1) return { kind: 'missing' as const, revision };
  const following = entries.length > 1 ? entries[(index + 1) % entries.length] : undefined;
  return {
    kind: 'detail' as const,
    revision,
    modified,
    profile,
    section: view,
    item: entries[index],
    next: following ? { title: following.title, slug: following.slug } : undefined
  };
}
export type VisiblePage = Extract<PublicPage, { profile: unknown }>;
