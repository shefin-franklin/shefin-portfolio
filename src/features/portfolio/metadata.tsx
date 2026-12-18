import type { Metadata } from 'next';
import { siteOrigin } from '@/app/site-origin';
import { labels, pageHead, pagePath } from '../../../server/src/shared/page-head';
import { entryTopics, type Section } from './entries';
import { offline, resolvePage } from './public-site';
import { pagePreviews } from './previews';

/** Generate canonical URLs and social previews from the same public data as the page. */
export async function details(section?: Section, slug?: string): Promise<Metadata> {
  const { site, item } = await resolvePage(section, slug);
  if (site === offline)
    return {
      title: section ? labels[section] : 'Portfolio',
      robots: { index: true, follow: true, nosnippet: true }
    };
  if (site.maintenance)
    return { title: 'Under maintenance', robots: { index: true, follow: true, nosnippet: true } };
  const { title, description } = pageHead(site, section, item);
  const origin = await siteOrigin();
  const path = pagePath(section ?? 'home', slug);
  const url = origin + path;
  const preview = pagePreviews[section ?? 'home'];
  const images = item
    ? [
        {
          url: origin + '/share' + path,
          width: 1200,
          height: 630,
          type: 'image/png',
          alt: item.title + ' by ' + site.name
        }
      ]
    : [
        {
          url: origin + preview.wide,
          width: preview.width,
          height: preview.height,
          type: 'image/png',
          alt: site.name + ' ' + (section ? labels[section] : 'portfolio homepage')
        }
      ];
  const topics = item ? entryTopics(item) : [];
  return {
    title: { absolute: title },
    description,
    authors: [{ name: site.name, url: origin }],
    alternates: {
      canonical: url,
      types: {
        'application/rss+xml': origin + '/feed.xml',
        ...(!section && { 'text/plain': origin + '/llms.txt' }),
        ...(item && { 'text/markdown': url + '/index.md' })
      }
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { 'max-image-preview': 'large', 'max-snippet': -1 }
    },
    keywords: [site.name, site.name.split(' ')[0], site.name + ' portfolio', ...topics],
    other: { thumbnail: item ? origin + '/share' + path : origin + preview.square },
    openGraph: {
      title,
      description,
      siteName: site.name,
      url,
      images,
      ...(section === 'blog' && item
        ? {
            type: 'article' as const,
            authors: [origin],
            tags: topics,
            publishedTime: item.date,
            modifiedTime: site.pageModified
          }
        : { type: 'website' as const })
    },
    twitter: { card: 'summary_large_image', title, description, images }
  };
}
