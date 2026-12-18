'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Showcase, Brand } from '@/app/showcase';
import styles from '@/app/showcase.module.css';
import { MaintenanceState, NotFoundState } from '@/components/status-states';
import type { PublicPage, PublicView, VisiblePage } from '../../../server/src/shared/public-page';
import christmas from './christmas/overlay.module.css';
import { ChristmasOverlay } from './christmas/overlay';
import { LivePortfolio } from './live-portfolio';
import dynamic from 'next/dynamic';
import { Visit } from './visitor';
import { StructuredData } from './structured-data';
import { useRouter } from 'next/navigation';
import { pagePreview } from './previews';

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
  const router = useRouter();
  useEffect(() => {
    if (page === initial) return;
    if (page.kind === 'maintenance' || page.kind === 'missing' || page.kind !== initial.kind) {
      // Next owns the robots and canonical tags when a page closes or reopens.
      router.refresh();
      return;
    }
    const { title, description, image, keywords } = pagePreview(page, origin);
    // Update existing Next metadata without remounting forms or resetting archive filters.
    document.title = title;
    const tags: Record<string, string> = {
      author: page.profile.name,
      keywords: keywords.join(','),
      description,
      thumbnail: image.url,
      'og:site_name': page.profile.name,
      'og:title': title,
      'og:description': description,
      'og:image': image.url,
      'og:image:alt': image.alt,
      'twitter:title': title,
      'twitter:description': description,
      'twitter:image': image.url,
      'twitter:image:alt': image.alt
    };
    for (const [name, content] of Object.entries(tags)) {
      document
        .querySelector<HTMLMetaElement>(`meta[name="${name}"], meta[property="${name}"]`)
        ?.setAttribute('content', content);
    }
  }, [page, initial, origin, router]);
  return (
    <>
      <Visit enabled={page.kind !== 'maintenance' && page.kind !== 'missing'} />
      <LivePortfolio revision={page.revision} view={view} entry={slug} onPage={setLive} />
      {page.kind === 'maintenance' || page.kind === 'missing' ? (
        <main className='flex min-h-dvh items-center justify-center p-6'>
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
      <main>
        <StructuredData page={page} origin={origin} />
        {page.kind === 'home' ? (
          <Home page={page} />
        ) : page.kind === 'list' ? (
          <Browse section={page.section} items={page.items} />
        ) : (
          <Detail section={page.section} item={page.item} next={page.next} author={site.name} />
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
