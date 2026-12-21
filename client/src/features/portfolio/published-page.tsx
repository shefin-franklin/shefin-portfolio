'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import QueryProvider from '@/components/layout/query-provider';
import { Showcase, Brand } from '@/components/showcase/showcase';
import styles from '@/components/showcase/showcase.module.css';
import { MaintenanceState, NotFoundState } from '@/components/status-states';
import type { PublicPage, PublicView, VisiblePage } from '#shared/public-page';
import christmas from './christmas/overlay.module.css';
import { ChristmasOverlay } from './christmas/overlay';
import { LivePortfolio } from './live-portfolio';
import dynamic from 'next/dynamic';
import { Visit } from './visitor';
import { StructuredData } from './seo/structured-data';
import { pageHead } from '#shared/page-head';

// Keep the home contact form, list filters and detail actions in separate
// client bundles. Each active view still renders to HTML on the server.
const Home = dynamic(() => import('./home').then((module) => module.Home));
const Browse = dynamic(() => import('./browser').then((module) => module.Browse));
const Detail = dynamic(() => import('./detail').then((module) => module.Detail));

type Props = { initial: PublicPage; origin: string; view: PublicView; slug?: string };

/** Hydrate server HTML once. Apply later saves in place, preserving filters, scroll and focus. */
export function PublishedPage({ initial, view, slug, origin }: Props) {
  // The server keys this component by route and initial revision. A restored
  // database may restart its counter, so a changed revision can also be lower.
  const [page, setLive] = useState(initial);
  useEffect(() => {
    if (page === initial) return;
    const head =
      page.kind === 'maintenance'
        ? { title: 'Under maintenance', description: '' }
        : page.kind === 'missing'
          ? { title: 'Page not found', description: '' }
          : pageHead(page.profile, page.section, page.item);
    document.title = head.title;
    // Keep the tab and existing preview tags consistent between navigations.
    for (const tag of document.querySelectorAll(
      'meta[property="og:title"],meta[name="twitter:title"]'
    )) {
      tag.setAttribute('content', head.title);
    }
    for (const tag of document.querySelectorAll(
      'meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]'
    )) {
      tag.setAttribute('content', head.description);
    }
  }, [page, initial]);
  return (
    <>
      <Visit enabled={page.kind !== 'maintenance' && page.kind !== 'missing'} />
      <LivePortfolio revision={page.revision} view={view} entry={slug} onPage={setLive} />
      {page.kind === 'maintenance' || page.kind === 'missing' ? (
        <main
          data-portfolio-state={page.kind}
          className='flex min-h-dvh items-center justify-center p-6'
        >
          {page.kind === 'maintenance' ? <MaintenanceState /> : <NotFoundState />}
        </main>
      ) : (
        <Content page={page} origin={origin} />
      )}
    </>
  );
}

/** Stable layout shared by home, listing and detail routes. */
function Content({ page, origin }: { page: VisiblePage; origin: string }) {
  const site = page.profile;
  const profiles = site.links;
  return (
    <Showcase
      name={site.name}
      github={site.github}
      iconClassName={site.christmas?.enabled ? christmas.hat : undefined}
    >
      {site.christmas?.enabled && (
        <ChristmasOverlay snow={site.christmas.snow} home={page.kind === 'home'} />
      )}
      <main data-portfolio-state={page.kind}>
        <StructuredData page={page} origin={origin} />
        {page.kind === 'home' ? (
          <Home page={page} />
        ) : (
          <QueryProvider>
            {page.kind === 'list' ? (
              <Browse section={page.section} items={page.items} />
            ) : (
              <Detail section={page.section} item={page.item} next={page.next} author={site.name} />
            )}
          </QueryProvider>
        )}
      </main>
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
          <Link prefetch={false} href='/privacy-policy'>
            Privacy Policy
          </Link>
          <Link prefetch={false} href='/terms-of-service'>
            Terms of Service
          </Link>
        </nav>
      </footer>
    </Showcase>
  );
}
