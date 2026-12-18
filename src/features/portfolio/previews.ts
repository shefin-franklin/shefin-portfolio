import { pageHead, labels, pagePath } from '../../../server/src/shared/page-head';
import type { VisiblePage } from '../../../server/src/shared/public-page';
import { entryTopics } from './entries';

/** Keep canonical URLs stable. Only version a share image when its public page changes. */
export function imagePath(path: string, modified?: string) {
  const route = path === '/' ? '/share/home' : '/share' + path;
  return modified ? route + '?v=' + encodeURIComponent(modified) : route;
}

export function pagePreview(page: VisiblePage, origin: string) {
  const site = page.profile;
  const entries = page.kind === 'home' ? [...page.projects, ...page.blog] : (page.items ?? []);
  const topics = page.item
    ? entryTopics(page.item)
    : [...new Set(entries.flatMap((entry) => entry.topics))].slice(0, 8);
  const path = pagePath(page.section ?? 'home', page.item?.slug);
  const head = pageHead(site, page.section, page.item, entries[0]);
  const alt = page.item
    ? page.item.title + ' by ' + site.name
    : site.name + ' ' + (page.section ? labels[page.section] : 'portfolio');
  return {
    ...head,
    url: origin + path,
    topics,
    keywords: [site.name, ...(page.kind === 'home' ? [site.degree, site.college] : []), ...topics],
    image: {
      url: origin + imagePath(path, page.modified),
      width: 1200,
      height: 630,
      type: 'image/png',
      alt
    }
  };
}
