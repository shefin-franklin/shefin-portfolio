import type { Metadata } from 'next';
import { siteOrigin } from '@/app/site-origin';
import { profileLinks, type Portfolio } from '../../../server/src/portfolio-schema';
import { summarize, type Section } from './entries';
import { offline, resolvePage } from './public-site';
import { pagePreviews, previewSchema } from './previews';

const labels = { projects: 'Projects', blog: 'Blog' };
export async function details(section?: Section, slug?: string): Promise<Metadata> {
  const { site, item } = await resolvePage(section, slug);
  if (site === offline)
    return {
      title: section ? labels[section] : 'Portfolio',
      robots: { index: true, follow: true, nosnippet: true }
    };
  if (site.maintenance)
    return { title: 'Under maintenance', robots: { index: true, follow: true, nosnippet: true } };
  const title = section
    ? (item?.title ?? labels[section]) + ' | ' + site.name
    : site.name + ' | Portfolio';
  const description =
    item?.summary ??
    (section === 'blog'
      ? 'Writing by ' + site.name + ' on interface design, publishing and building web apps.'
      : section === 'projects'
        ? 'Explore projects by ' + site.name + ' with implementation notes and source code.'
        : site.bio);

  const origin = await siteOrigin();
  const path = section ? '/' + section + (slug ? '/' + slug : '') : '/';
  const url = origin + path;
  const preview = pagePreviews[section ?? 'home'];
  const images = item
    ? [origin + '/share' + path]
    : [
        {
          url: origin + preview.wide,
          width: preview.width,
          height: preview.height,
          type: 'image/png',
          alt: site.name + ' ' + (section ? labels[section] : 'portfolio homepage')
        }
      ];
  const topics = item ? summarize(item).topics : [];
  return {
    title: { absolute: title },
    description,
    authors: [{ name: site.name, url: origin }],
    alternates: { canonical: url },
    robots: {
      index: true,
      follow: true,
      googleBot: { 'max-image-preview': 'large', 'max-snippet': -1 }
    },
    keywords: [site.name, site.name.split(' ')[0], site.name + ' portfolio', ...topics],
    ...(!item && { other: { thumbnail: origin + preview.square } }),
    openGraph: {
      title,
      description,
      siteName: site.name,
      url,
      images,
      ...(section === 'blog' && item
        ? { type: 'article' as const, authors: [origin], tags: topics, publishedTime: item.date }
        : { type: 'website' as const })
    },
    twitter: { card: 'summary_large_image', title, description, images }
  };
}
export async function StructuredData({
  site,
  section,
  slug
}: {
  site: Portfolio;
  section?: Section;
  slug?: string;
}) {
  const origin = await siteOrigin();
  const profiles = profileLinks(site);
  const person = {
    '@type': 'Person',
    '@id': origin + '/#author',
    name: site.name,
    alternateName: site.name.split(' ')[0],
    url: origin + '/',
    sameAs: profiles.length ? profiles.map(({ url }) => url) : undefined,
    description: site.bio,
    affiliation: { '@type': 'CollegeOrUniversity', name: site.college }
  };
  const website = {
    '@type': 'WebSite',
    '@id': origin + '/#website',
    name: site.name + ' Portfolio',
    alternateName: site.name,
    url: origin + '/',
    author: { '@id': person['@id'] }
  };
  const graph: object[] = [person, website];
  if (section) {
    const base = origin + '/' + section;
    const item = site[section].find((i) => i.slug === slug);
    if (item) {
      const url = base + '/' + slug;
      graph.push({
        '@type': section === 'blog' ? 'BlogPosting' : 'CreativeWork',
        name: item.title,
        headline: item.title,
        url,
        mainEntityOfPage: url,
        author: { '@id': person['@id'] },
        description: item.summary,
        keywords: summarize(item).topics,
        datePublished: item.date,
        image: origin + '/share/' + section + '/' + slug,
        isPartOf: { '@id': website['@id'] }
      });
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: [
          ['Home', origin + '/'],
          [labels[section], base],
          [item.title, url]
        ].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item }))
      });
    } else
      graph.push({
        '@type': 'CollectionPage',
        ...previewSchema(origin, section),
        url: base,
        name: labels[section] + ' | ' + site.name,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: site[section].map((i, n) => ({
            '@type': 'ListItem',
            position: n + 1,
            url: base + '/' + i.slug,
            name: i.title
          }))
        }
      });
  } else
    graph.push({
      '@type': 'ProfilePage',
      url: origin + '/',
      ...previewSchema(origin),
      mainEntity: { '@id': person['@id'] }
    });
  return (
    <script
      type='application/ld+json'
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
          /</g,
          '\\u003c'
        )
      }}
    />
  );
}
