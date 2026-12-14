import type { MetadataRoute } from 'next';
import { getSite } from './portfolio';
import { siteOrigin } from './site-origin';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, site] = await Promise.all([siteOrigin(), getSite()]);
  return [
    '',
    '/blog',
    '/projects',
    ...(['blog', 'projects'] as const).flatMap((section) =>
      site[section].filter((item) => item.published).map((item) => '/' + section + '/' + item.slug)
    )
  ].map((path) => ({ url: origin + (path || '/') }));
}
