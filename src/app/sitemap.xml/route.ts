import { getPublishedSite } from '@/features/portfolio/public-site';
import { siteOrigin } from '../site-origin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [origin, site] = await Promise.all([siteOrigin(), getPublishedSite().catch(() => null)]);
  // Keep the previous sitemap valid while the API restarts.
  if (!site || site.maintenance)
    return new Response('Please retry shortly.', {
      status: 503,
      headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' }
    });
  const paths = [
    '/',
    '/blog',
    '/projects',
    ...(['blog', 'projects'] as const).flatMap((section) =>
      site[section].map((item) => '/' + section + '/' + item.slug)
    )
  ];
  // The schema limits slugs to lowercase ASCII letters, numbers and hyphens.
  const urls = paths.map((path) => '<url><loc>' + origin + path + '</loc></url>');
  return new Response(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>'
    ].join('\n'),
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
  );
}
