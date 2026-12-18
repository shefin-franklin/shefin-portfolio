import type { Entry, Section } from './entries.ts';
import type { Portfolio } from '../portfolio-schema.ts';

export const labels = { projects: 'Projects', blog: 'Blog' };

/** A short suggestion for search snippets. Preserve complete words and Unicode characters. */
export function snippet(text: string) {
  const clean = text.replace(/\s+/gu, ' ').trim();
  const letters = Array.from(clean);
  if (letters.length <= 160) return clean;
  const prefix = letters.slice(0, 159).join('');
  const sentence = prefix.match(/^.{90,}[.!?](?=\s)/u);
  if (sentence) return sentence[0];
  return (prefix.replace(/\s+\S*$/u, '').trimEnd() || prefix) + '…';
}

export function pagePath(view: Section | 'home', slug?: string) {
  return view === 'home' ? '/' : '/' + view + (slug ? '/' + slug : '');
}

export function archiveHead(name: string, section: Section, featured?: { title: string }) {
  const intro = section === 'blog' ? 'Read posts by ' : 'Browse projects by ';
  return {
    title: labels[section] + ' | ' + name,
    description: snippet(intro + name + (featured ? ', including “' + featured.title + '”.' : '.'))
  };
}

/** Share the same text across Next.js, live edits, JSON-LD and the dashboard audit. */
export function pageHead(
  site: Pick<Portfolio, 'name' | 'bio'>,
  section?: Section,
  item?: Entry,
  featured?: { title: string }
) {
  const { name, bio } = site;
  if (item) return { title: item.title + ' | ' + name, description: snippet(item.summary) };
  if (section) return archiveHead(name, section, featured);
  const intro = bio.match(/^I(?:'m|’m| am) (.+?)[.!?](?:\s|$)/u);
  // Keep a long first-person introduction readable in a short search result.
  const home =
    intro && bio.length > 160 ? name + ' is ' + intro[1] + '. Explore projects and posts.' : bio;
  return { title: name + ' | Portfolio', description: snippet(home) };
}
