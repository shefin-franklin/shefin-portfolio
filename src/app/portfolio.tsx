import { cache, type ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icons } from '@/components/icons';
import { Cover } from '@/features/portfolio/cover';
import { Browse } from '@/features/portfolio/browser';
import { Detail } from '@/features/portfolio/detail';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { PostCover } from '@/features/portfolio/post-cover';
import { postDate, summarize, type Section } from '@/features/portfolio/entries';
import { initial } from '../../server/src/portfolio-defaults';
import { apiOrigin } from '@/lib/api-origin';

import type { Portfolio } from '../../server/src/portfolio-schema';
import { Showcase, Brand } from './showcase';
import styles from './showcase.module.css';

export const getSite = cache(async (): Promise<Portfolio> => {
  try {
    const res = await fetch(apiOrigin + '/api/portfolio', {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000)
    });
    if (res.ok) return await res.json();
  } catch {
    // Public pages can still render while the API starts up.
  }
  return initial;
});

const labels = { projects: 'Projects', blog: 'Blog' };
export async function details(section?: Section, slug?: string) {
  const site = await getSite();
  const item = section && site[section].find((entry) => entry.slug === slug);
  if (slug && !item) notFound();
  const title = section
    ? (item?.title ?? labels[section]) + ' | ' + site.name
    : site.name + ' | Portfolio';
  const description =
    item?.summary ??
    (section === 'blog'
      ? 'Writing by ' + site.name + ' on design and web development.'
      : section === 'projects'
        ? 'Explore projects by ' + site.name + ' and the technologies behind them.'
        : site.bio);
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, siteName: site.name },
    twitter: { card: 'summary' as const, title, description }
  };
}
export function Frame({ site, children }: { site: Portfolio; children: ReactNode }) {
  return (
    <Showcase name={site.name} github={site.github}>
      <LivePortfolio revision={site.revision} />
      <main>{children}</main>
      <footer className={styles.wrap}>
        <Brand name={site.name} />
        <p>
          <a href={site.github}>GitHub ↗</a>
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
                <Cover kind={item.cover} />
              ) : (
                <div className={styles.thumbnail}>
                  <PostCover title={item.title} slug={item.slug} />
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
  const site = await getSite();
  const item = site[section].find((entry) => entry.slug === slug);
  if (slug && !item) notFound();
  return (
    <Frame site={site}>
      {item ? (
        <Detail section={section} item={item} items={site[section]} author={site.name} />
      ) : (
        <Browse section={section} items={site[section].map(summarize)} />
      )}
    </Frame>
  );
}
