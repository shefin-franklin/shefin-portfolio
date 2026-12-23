'use client';

import Link from 'next/link';
import { Icons } from '@/components/icons';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { LoadingStatus } from '@/components/loading-ring';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import type { PublishedBio } from '#shared/bio';
import { BioCard } from './card';
import { Sharing } from './sharing';
import s from './bio.module.css';

const Report = dynamic(() => import('./report'), {
  loading: () => <LoadingStatus>Loading report form…</LoadingStatus>
});

function count(page: PublishedBio, link?: string) {
  if (
    navigator.doNotTrack === '1' ||
    ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)
  )
    return;
  // Analytics never block navigation and need no account cookies.
  void fetch('/api/bio/page/' + page.handle + '/events', {
    method: 'POST',
    credentials: 'omit',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revision: page.revision, link })
  }).catch(() => {});
}

export function Reader({ page, url }: { page: PublishedBio; url: string }) {
  const router = useRouter();
  const viewed = useRef('');
  useLiveUpdates('/api/bio/page/' + page.handle + '/updates', () => router.refresh());
  useEffect(() => {
    if (viewed.current !== page.handle) {
      count(page);
      viewed.current = page.handle;
    }
    // Re-read when a schedule changes even when nobody has edited the page.
    if (page.refreshAfterMs === null) return;
    const timer = setTimeout(
      () => router.refresh(),
      Math.min(page.refreshAfterMs + 50, 2_147_000_000)
    );
    return () => clearTimeout(timer);
  }, [page, router]);
  const [open, setOpen] = useState(false);
  return (
    <main className={s.public}>
      <BioCard page={page} click={(id) => count(page, id)} />
      <Sharing url={url} revision={page.revision} />
      <footer>
        <Link href='/link-in-bio'>
          Create your own link page <Icons.arrowRight size={14} className='inline' aria-hidden />
        </Link>
        <button aria-expanded={open} onClick={() => setOpen(!open)}>
          Report page
        </button>
      </footer>
      {open && <Report key={url} page={page} />}
    </main>
  );
}
