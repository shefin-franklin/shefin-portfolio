import type { Entry, Section } from './entries';
import type { Portfolio } from '../../../server/src/portfolio-schema';

export const labels = { projects: 'Projects', blog: 'Blog' };

/** Derive the same title and description during server rendering and live edits. */
export function pageHead(site: Pick<Portfolio, 'name' | 'bio'>, section?: Section, item?: Entry) {
  const title = section
    ? (item?.title ?? labels[section]) + ' | ' + site.name
    : site.name + ' | Portfolio';
  const description =
    item?.summary ??
    (section === 'blog'
      ? 'Writing by ' + site.name + ' on interface design, publishing and building web apps.'
      : section === 'projects'
        ? 'Explore projects by ' + site.name + ' with implementation notes and source code.'
        : site.bio);

  return { title, description };
}
