import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { fetchResponse } from '@/lib/http';
import { apiOrigin } from '@/lib/api-origin';
import { initial } from '#shared/portfolio-defaults';
import { entrySchema, portfolioSchema, type Portfolio } from '#shared/portfolio-schema';
import { publicPage, type PublicView } from '#shared/public-page';
import { isScheduled, type Section } from './entries';
import { parseCards } from './page-response';

// This sentinel tells live updates to retry a full read, even at revision zero.
export const offline: Portfolio = { ...initial, github: '', linkedin: '', blog: [], projects: [] };
type View = PublicView | 'all' | 'qr' | 'shortener' | 'bio' | 'gradescope';
type Site = Portfolio & { pageModified?: string };

async function readSite(view: View, slug?: string, cards = false) {
  try {
    const query =
      view === 'all'
        ? ''
        : '?' +
          new URLSearchParams({
            view,
            ...(slug && { slug }),
            ...(cards && { format: 'page' })
          });
    const res = await fetchResponse(
      apiOrigin + '/api/portfolio' + query,
      { cache: 'no-store' },
      4000
    );
    if (res.status === 503) {
      const status = await res.json();
      if (status.maintenance === true && Number.isSafeInteger(status.revision))
        return { ...offline, maintenance: true, revision: status.revision as number };
    }
    if (res.ok) {
      const data = await res.json();
      // Older APIs ignore the format parameter and return the full site.
      if (cards && data?.kind && (view === 'home' || view === 'blog' || view === 'projects'))
        return parseCards(view, data);
      const site = portfolioSchema.parse(data);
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

export const getSite = cache(async (view: View = 'home', slug?: string): Promise<Site> => {
  const site = await readSite(view, slug);
  if ('kind' in site) throw Error('Expected a full portfolio');
  return site;
});

// An outage must not turn a real URL into a permanent 404 or an empty sitemap.
export async function getPublishedSite(section?: Section, slug?: string) {
  const site = await getSite(section ?? 'all', slug);
  if (site === offline) throw Error('Published portfolio temporarily unavailable');
  return site;
}

// Share the final projection between metadata and HTML, never between requests.
export const resolvePage = cache(async (section?: Section, slug?: string) => {
  if (slug !== undefined && !entrySchema.shape.slug.safeParse(slug).success) notFound();
  const view = section ?? 'home';
  const result = await readSite(view, slug, !slug);
  if ('kind' in result) return result;
  if (result === offline) return null;
  const site: Site = result;
  const page = publicPage(site, view, slug, site.pageModified);
  if (page.kind === 'missing') {
    if (
      section === 'projects' &&
      slug &&
      /^(money|math|geometry|units|writing|developer|time|engineering)-lab$/.test(slug)
    )
      redirect('/projects');
    notFound();
  }
  return page;
});
