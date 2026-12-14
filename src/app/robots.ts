import type { MetadataRoute } from 'next';
import { siteOrigin } from './site-origin';
export const dynamic = 'force-dynamic';
export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/api/covers/'],
      disallow: [
        '/admin',
        '/auth',
        '/apps/',
        '/api/',
        '/access-denied',
        '/maintenance',
        '/dashboard',
        '/v1/'
      ]
    },
    sitemap: (await siteOrigin()) + '/sitemap.xml'
  };
}
