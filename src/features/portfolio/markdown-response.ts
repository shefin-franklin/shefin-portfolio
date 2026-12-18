import { siteOrigin } from '@/app/site-origin';
import { entrySchema } from '../../../server/src/portfolio-schema';
import { pagePath } from '../../../server/src/shared/page-head';
import { publicPage } from '../../../server/src/shared/public-page';
import { getSite, offline } from './public-site';
import { renderEntry } from './llms';
import type { Section } from './entries';

/** The Markdown alternate uses the same public snapshot and canonical URL as HTML. */
export function entryMarkdown(section: Section) {
  return async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    const missing = () => new Response('Page not found.', { status: 404, headers });
    if (!entrySchema.shape.slug.safeParse(slug).success) return missing();
    const site = await getSite(section, slug);
    if (site === offline || site.maintenance) {
      return new Response('Please retry shortly.', {
        status: 503,
        headers: { ...headers, 'Retry-After': '60' }
      });
    }
    const page = publicPage(site, section, slug, site.pageModified);
    if (page.kind !== 'detail') return missing();
    const origin = await siteOrigin();
    return new Response(renderEntry(origin, page), {
      headers: {
        ...headers,
        'Content-Type': 'text/markdown; charset=utf-8',
        Link: '<' + origin + pagePath(section, slug) + '>; rel="canonical"'
      }
    });
  };
}
