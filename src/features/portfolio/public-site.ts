import { cache } from 'react';
import { publicPage } from '../../../server/src/shared/public-page';
import { notFound } from 'next/navigation';
import { fetchResponse } from '@/lib/http';
import { apiOrigin } from '@/lib/api-origin';
import { initial } from '../../../server/src/portfolio-defaults';
import { portfolioSchema, type Portfolio } from '../../../server/src/portfolio-schema';
import { isScheduled, type Section } from './entries';

// This sentinel tells live updates to retry a full read, even at revision zero.
export const offline: Portfolio = { ...initial, github: '', linkedin: '', blog: [], projects: [] };
/** Deduplicate metadata and page reads within a request without retaining stale pages. */
export const getSite = cache(
  async (
    view: Section | 'home' | 'all' = 'home',
    slug?: string
  ): Promise<Portfolio & { pageModified?: string }> => {
    try {
      const query =
        view === 'all' ? '' : '?' + new URLSearchParams({ view, ...(slug && { slug }) });
      const res = await fetchResponse(
        apiOrigin + '/api/portfolio' + query,
        { cache: 'no-store' },
        4000
      );
      if (res.status === 503) {
        const status = await res.json();
        if (status.maintenance === true && Number.isSafeInteger(status.revision))
          return { ...offline, maintenance: true, revision: status.revision };
      }
      if (res.ok) {
        const site = portfolioSchema.parse(await res.json());
        return {
          ...site,
          pageModified: res.headers.get('X-Page-Modified') ?? undefined,
          blog: site.blog.filter((i) => i.published && !isScheduled(i)),
          projects: site.projects.filter((i) => i.published && !isScheduled(i))
        };
      }
    } catch {
      // Production renders a reconnecting state. Local development can use the sample site.
    }
    if (process.env.NODE_ENV === 'production' || process.env.API_ORIGIN) return offline;
    return initial;
  }
);

// Share one validated snapshot between server HTML, metadata and structured data.
export const resolvePage = cache(async (section?: Section, slug?: string) => {
  const view = section ?? 'home';
  const site = await getSite(view, slug);
  if (site === offline) return null;
  const page = publicPage(site, view, slug, site.pageModified);
  if (page.kind === 'missing') notFound();
  return page;
});
