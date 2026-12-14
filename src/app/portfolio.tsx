import { siteOrigin } from './site-origin';
import type { Metadata } from 'next';
import { cache, type ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icons } from '@/components/icons';
import { Cover } from '@/features/portfolio/cover';
import { Browse } from '@/features/portfolio/browser';
import { Detail } from '@/features/portfolio/detail';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { postDate, summarize, type Section } from '@/features/portfolio/entries';
import { initial } from '../../server/src/portfolio-defaults';
import { apiOrigin } from '@/lib/api-origin';

import { portfolioSchema, type Portfolio } from '../../server/src/portfolio-schema';
import { Showcase, Brand } from './showcase';
import styles from './showcase.module.css';

export const pagePreviews = {
  home: {
    wide: '/portfolio-homepage.png',
    square: '/portfolio-homepage-square.png',
    width: 2320,
    height: 1218,
    size: 1120
  },
  blog: {
    wide: '/portfolio-blog.png',
    square: '/portfolio-blog-square.png',
    width: 2320,
    height: 1218,
    size: 1600
  },
  projects: {
    wide: '/portfolio-projects.png',
    square: '/portfolio-projects-square.png',
    width: 2240,
    height: 1176,
    size: 1560
  }
};

function previewSchema(origin: string, section?: Section) {
  const { square, size } = pagePreviews[section ?? 'home'];
  return {
    primaryImageOfPage: { '@type': 'ImageObject', url: origin + square, width: size, height: size },
    thumbnailUrl: origin + square
  };
}

export const linkedInUrl = 'https://www.linkedin.com/in/shefin-franklin/';

const offline: Portfolio = { ...initial, blog: [], projects: [] };
function Reconnecting() {
  return (
    <p role='status' className={styles.wrap}>
      Projects and posts are temporarily unavailable. Reconnecting…
    </p>
  );
}
export const getSite = cache(async (): Promise<Portfolio> => {
  try {
    const res = await fetch(apiOrigin + '/api/portfolio', {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000)
    });
    if (res.ok) {
      const site = portfolioSchema.parse(await res.json());
      return {
        ...site,
        blog: site.blog.filter((i) => i.published),
        projects: site.projects.filter((i) => i.published)
      };
    }
  } catch {
    // The local starter can be previewed without running a database.
  }
  if (process.env.NODE_ENV === 'production' || process.env.API_ORIGIN) return offline;
  return initial;
});

// An outage must not turn a real URL into a permanent 404 or an empty sitemap.
export async function getPublishedSite() {
  const site = await getSite();
  if (site === offline) throw Error('Published portfolio temporarily unavailable');
  return site;
}
const labels = { projects: 'Projects', blog: 'Blog' };
export async function details(section?: Section, slug?: string): Promise<Metadata> {
  const site = slug ? await getPublishedSite() : await getSite();
  const item = section && site[section].find((entry) => entry.slug === slug);
  if (slug && !item) notFound();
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
  const person = {
    '@type': 'Person',
    '@id': origin + '/#author',
    name: site.name,
    alternateName: site.name.split(' ')[0],
    url: origin + '/',
    sameAs: [site.github, linkedInUrl],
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
export function Frame({ site, children }: { site: Portfolio; children: ReactNode }) {
  return (
    <Showcase name={site.name} github={site.github}>
      <LivePortfolio revision={site === offline ? null : site.revision} />
      <main>{children}</main>
      <footer className={styles.wrap}>
        <Brand name={site.name} />
        <p>
          <a href={site.github} rel='me'>
            GitHub ↗
          </a>
          <a className='ml-4' href={linkedInUrl} rel='me'>
            LinkedIn ↗
          </a>
        </p>
        <nav>
          <Link href='/'>Home</Link>
          <Link href='/projects'>Projects</Link>
          <Link href='/blog'>Blog</Link>
          <Link href='/privacy-policy'>Privacy Policy</Link>
          <Link href='/terms-of-service'>Terms of Service</Link>
        </nav>
      </footer>
    </Showcase>
  );
}
export function Entries({
  site,
  section,
  home = false
}: {
  site: Portfolio;
  section: Section;
  home?: boolean;
}) {
  if (site === offline) return <Reconnecting />;
  const projects = section === 'projects';
  const items = home ? site[section].slice(0, 3) : site[section];
  return (
    <div className={styles.entries}>
      {home && (
        <div className={styles.sectionTitle}>
          <h2>{section === 'projects' ? 'Selected projects' : 'Latest writing'}</h2>
          <Link href={'/' + section}>
            All {section === 'projects' ? 'projects' : 'posts'} <Icons.arrowRight size={17} />
          </Link>
        </div>
      )}
      {items.length === 0 && (
        <p>{section === 'projects' ? 'No projects published yet.' : 'No posts published yet.'}</p>
      )}
      <div className={projects ? styles.projectGrid : styles.writing}>
        {items.map((item) => {
          const { topics, minutes } = summarize(item);
          return (
            <Link className={styles.entry} href={'/' + section + '/' + item.slug} key={item.slug}>
              {projects ? (
                <Cover item={item} section={section} />
              ) : (
                <div className={styles.thumbnail}>
                  <Cover item={item} section={section} thumbnail />
                </div>
              )}
              <div className={projects ? styles.projectBody : styles.story}>
                {!projects && (
                  <div className={styles.byline}>
                    {topics[0] && <strong>{topics[0]}</strong>}
                    {item.date && <time dateTime={item.date}>{postDate(item.date)}</time>}
                    <span>
                      <Icons.clock size={14} /> {minutes} min read
                    </span>
                  </div>
                )}
                <h3>{item.title}</h3>
                <p>{item.summary}</p>
                {projects && topics.length > 0 && (
                  <div className={styles.projectTags}>
                    {topics.map((topic) => (
                      <span key={topic}>{topic}</span>
                    ))}
                  </div>
                )}
                {projects && (
                  <span className={styles.readMore}>
                    Explore project <Icons.arrowRight size={16} />
                  </span>
                )}
              </div>
              {!projects && <Icons.arrowRight size={20} />}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
export async function Collection({ section, slug }: { section: Section; slug?: string }) {
  const site = slug ? await getPublishedSite() : await getSite();
  const item = site[section].find((entry) => entry.slug === slug);
  if (slug && !item) notFound();
  return (
    <Frame site={site}>
      <StructuredData site={site} section={section} slug={slug} />
      {site === offline ? (
        <Reconnecting />
      ) : item ? (
        <Detail section={section} item={item} items={site[section]} author={site.name} />
      ) : (
        <Browse section={section} items={site[section].map(summarize)} />
      )}
    </Frame>
  );
}
