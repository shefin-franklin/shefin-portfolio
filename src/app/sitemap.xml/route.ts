import { discoveryResponse, xml } from '@/features/portfolio/discovery';
import { imagePath } from '@/features/portfolio/previews';

export const dynamic = 'force-dynamic';

/** Omit unknown modification times instead of dating every page on each crawl. */
export function GET() {
  return discoveryResponse('application/xml', (origin, { pages }) =>
    [
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
      ...pages.map(({ path, modified }) =>
        [
          '<url><loc>' + xml(origin + path) + '</loc>',
          modified ? '<lastmod>' + modified + '</lastmod>' : '',
          '<image:image><image:loc>' +
            xml(origin + imagePath(path, modified)) +
            '</image:loc></image:image></url>'
        ].join('')
      ),
      '</urlset>'
    ].join('\n')
  );
}
