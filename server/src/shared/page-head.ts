import type { Entry, Section } from './entries.ts';
import type { Portfolio } from '../portfolio-schema.ts';

export function pagePath(view: Section | 'home', slug?: string) {
  return view === 'home' ? '/' : '/' + view + (slug ? '/' + slug : '');
}

export const labels = { projects: 'Projects', blog: 'Blog' };
const titles = { projects: 'Web Development Projects', blog: 'Web Development Blog' };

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

/** Share the same text across Next.js, live edits, JSON-LD and the dashboard audit. */
export function pageHead(site: Pick<Portfolio, 'name' | 'bio'>, section?: Section, item?: Entry) {
  const { name, bio } = site;
  const title = section
    ? (item?.title ?? titles[section]) + ' | ' + name
    : name + ' | Web Development Portfolio';
  const intro = bio.match(/^I(?:'m|’m| am) (.+?)[.!?](?:\s|$)/u);
  // Keep a long first-person introduction readable in a short search result.
  const home =
    intro && bio.length > 160
      ? name + ' is ' + intro[1] + '. Explore web projects and development notes.'
      : bio;
  const description =
    item?.summary ??
    (section === 'blog'
      ? 'Read ' +
        name +
        '’s notes on building web apps, from interface design and authentication to publishing and deployment.'
      : section === 'projects'
        ? 'Explore web development projects by ' +
          name +
          ', with implementation notes, technologies, source code and live demos.'
        : home);
  return { title, description: snippet(description) };
}
