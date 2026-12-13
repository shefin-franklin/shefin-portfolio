import { cache, type ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { IconArrowUpRight, IconArrowRight, IconCode, IconNotes } from '@tabler/icons-react';
import { initial } from '../../server/src/portfolio-defaults';
import { apiOrigin } from '@/lib/api-origin';
import { buttonVariants } from '@/components/ui/button';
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
type Section = 'projects' | 'blog';
const labels = { projects: 'Projects', blog: 'Blog' };
export async function details(section?: Section, slug?: string) {
  const site = await getSite();
  const item = section && site[section].find((entry) => entry.slug === slug);
  if (slug && !item) notFound();
  const title = section
    ? (item?.title ?? labels[section]) + ' | ' + site.name
    : site.name + ' | Portfolio';
  const description = item?.summary ?? site.bio;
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
  const Icon = section === 'projects' ? IconCode : IconNotes;
  const items = home ? site[section].slice(0, 3) : site[section];
  return (
    <div className={styles.entries}>
      {home && (
        <div className={styles.sectionTitle}>
          <h2>{section === 'projects' ? 'Selected projects' : 'Latest writing'}</h2>
          <Link href={'/' + section}>
            All {section === 'projects' ? 'projects' : 'posts'} <IconArrowRight size={17} />
          </Link>
        </div>
      )}
      {items.length === 0 && (
        <p>{section === 'projects' ? 'No projects published yet.' : 'No posts published yet.'}</p>
      )}
      {items.map((item, index) => (
        <Link className={styles.entry} href={'/' + section + '/' + item.slug} key={item.slug}>
          {home && section === 'projects' && index === 0 ? (
            <span className={styles.cover} aria-hidden='true'>
              <Icon size={42} stroke={1.5} />
            </span>
          ) : (
            <Icon size={24} />
          )}
          <div>
            <h3>{item.title}</h3>
            <p>{item.summary}</p>
            {home && section === 'projects' && index === 0 && (
              <span className={styles.readMore}>
                Explore project <IconArrowRight size={16} />
              </span>
            )}
          </div>
          <IconArrowUpRight size={20} />
        </Link>
      ))}
    </div>
  );
}
export async function Collection({ section, slug }: { section: Section; slug?: string }) {
  const site = await getSite();
  const item = site[section].find((entry) => entry.slug === slug);
  if (slug && !item) notFound();
  return (
    <Frame site={site}>
      <div className={styles.reading}>
        <Link href={item ? '/' + section : '/'}>← {item ? labels[section] : 'Home'}</Link>
        <h1>{item?.title ?? labels[section]}</h1>
        {item ? (
          <>
            <p>{item.summary}</p>
            <div className={styles.prose}>{item.content}</div>
            {item.url && (
              <a className={buttonVariants({ variant: 'outline' })} href={item.url}>
                {section === 'projects' ? 'View project' : 'Related link'} <IconArrowUpRight />
              </a>
            )}
          </>
        ) : (
          <Entries section={section} site={site} />
        )}
      </div>
    </Frame>
  );
}
