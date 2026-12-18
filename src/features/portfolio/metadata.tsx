import type { Metadata } from 'next';
import { siteOrigin } from '@/app/site-origin';
import { labels } from '../../../server/src/shared/page-head';
import type { Section } from './entries';
import { resolvePage } from './public-site';
import { pagePreview } from './previews';

/** Generate canonical URLs and social previews from the same public data as the page. */
export async function details(section?: Section, slug?: string): Promise<Metadata> {
  const page = await resolvePage(section, slug);
  if (!page)
    return {
      title: section ? labels[section] : 'Portfolio',
      robots: { index: true, follow: true, nosnippet: true }
    };
  if (page.kind === 'maintenance')
    return { title: 'Under maintenance', robots: { index: true, follow: true, nosnippet: true } };
  const origin = await siteOrigin();
  const site = page.profile;
  const { title, description, url, image, keywords } = pagePreview(page, origin);
  const images = [image];
  return {
    title: { absolute: title },
    description,
    authors: [{ name: site.name, url: origin }],
    alternates: {
      canonical: url,
      types: {
        'application/rss+xml': origin + '/feed.xml',
        ...(!section && { 'text/plain': origin + '/llms.txt' })
      }
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { 'max-image-preview': 'large', 'max-snippet': -1 }
    },
    keywords,
    other: { thumbnail: image.url },
    openGraph: {
      title,
      description,
      siteName: site.name,
      url,
      images,
      ...(page.section === 'blog' && page.item
        ? { type: 'article' as const, authors: [origin] }
        : { type: 'website' as const })
    },
    twitter: { card: 'summary_large_image', title, description, images }
  };
}
