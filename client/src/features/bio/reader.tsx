'use client';

import Link from 'next/link';
import { Icons } from '@/components/icons';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useAppForm } from '@/lib/form';
import { fetchResponse, responseError, requestMessage } from '@/lib/http';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { reasons, type PublishedBio } from '#shared/bio';
import { BioCard } from './card';
import { Sharing } from './sharing';
import s from './bio.module.css';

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

function Report({ page }: { page: PublishedBio }) {
  const [feedback, setFeedback] = useState('');
  const [sent, setSent] = useState(false);
  const form = useAppForm({
    defaultValues: { reason: String(reasons[0]) },
    onSubmit: async ({ value }) => {
      try {
        const res = await fetchResponse('/api/bio/page/' + page.handle + '/report', {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...value, revision: page.revision })
        });
        if (!res.ok) throw await responseError(res);
        setSent(true);
        setFeedback('Thank you. Your report was sent for review.');
      } catch (error) {
        setFeedback(requestMessage(error, 'Unable to send the report.'));
      }
    }
  });
  return (
    <form
      className={s.stack}
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      {!sent && (
        <>
          <form.AppField name='reason'>
            {(field) => (
              <field.SelectField
                label='Reason for reporting'
                options={reasons.map((value) => ({ value, label: value }))}
              />
            )}
          </form.AppField>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(busy) => (
              <Button type='submit' disabled={busy}>
                Send report
              </Button>
            )}
          </form.Subscribe>
        </>
      )}
      <p role='status'>{feedback}</p>
    </form>
  );
}
