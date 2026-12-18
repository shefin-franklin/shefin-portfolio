import { Visit } from '@/features/portfolio/visitor';
import { MaintenanceState } from '@/components/status-states';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Icons } from '@/components/icons';
import { Cover } from '@/features/portfolio/cover';
import { Browse } from '@/features/portfolio/browser';
import { Detail } from '@/features/portfolio/detail';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { postDate, summarize, type Section } from '@/features/portfolio/entries';
import { profileLinks, type Portfolio } from '../../server/src/portfolio-schema';
import { StructuredData } from '@/features/portfolio/metadata';
import { offline, resolvePage } from '@/features/portfolio/public-site';
import { Showcase, Brand } from './showcase';
import styles from './showcase.module.css';

export function Frame({ site, children }: { site: Portfolio; children: ReactNode }) {
  if (site === offline)
    return (
      <main className='flex min-h-dvh items-center justify-center p-6'>
        <LivePortfolio revision={null} />
        <section className='max-w-md space-y-4 text-center' role='status'>
          <h1 className='text-2xl font-semibold'>Temporarily unavailable</h1>
          <p className='text-muted-foreground'>
            We couldn’t load the portfolio. Reconnecting automatically…
          </p>
        </section>
      </main>
    );
  const profiles = profileLinks(site);
  if (site.maintenance)
    return (
      <main className='flex min-h-dvh items-center justify-center p-6'>
        <LivePortfolio revision={site.revision} />
        <MaintenanceState />
      </main>
    );
  return (
    <Showcase name={site.name} github={site.github}>
      <LivePortfolio revision={site.revision} />
      <Visit />
      <main>{children}</main>
      <footer className={styles.wrap}>
        <Brand name={site.name} />
        {profiles.length > 0 && (
          <p className='flex flex-wrap gap-x-4 gap-y-2 sm:justify-end'>
            {profiles.map(({ label, url }) => (
              <a key={url} href={url} rel='me'>
                {label} ↗
              </a>
            ))}
          </p>
        )}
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
            <Link
              prefetch={false}
              className={styles.entry}
              href={'/' + section + '/' + item.slug}
              key={item.slug}
            >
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
  const { site, item } = await resolvePage(section, slug);
  return (
    <Frame site={site}>
      <StructuredData site={site} section={section} slug={slug} />
      {item ? (
        <Detail section={section} item={item} items={site[section]} author={site.name} />
      ) : (
        <Browse section={section} items={site[section].map(summarize)} />
      )}
    </Frame>
  );
}
