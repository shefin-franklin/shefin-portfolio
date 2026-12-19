import { cache } from 'react';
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
    view: Section | 'home' | 'all' | 'qr' | 'shortener' = 'home',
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

// An outage must not turn a real URL into a permanent 404 or an empty sitemap.
export async function getPublishedSite(section?: Section, slug?: string) {
  const site = await getSite(section ?? 'all', slug);
  if (site === offline) throw Error('Published portfolio temporarily unavailable');
  return site;
}

// Page rendering and metadata must agree on which published URLs exist.
export async function resolvePage(section?: Section, slug?: string) {
  const site = await getSite(section ?? 'home', slug);
  const item = section && site[section].find((entry) => entry.slug === slug);
  if (site !== offline && slug && !item && !site.maintenance) notFound();
  return { site, item };
}
