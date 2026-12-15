'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Cover } from '@/features/portfolio/cover';
import { responseError } from '@/lib/api-client';
import { applicationHeaders } from '@/lib/applications';
import type { Portfolio } from '../../../../server/src/portfolio-schema';
import {
  isAdmin,
  canEdit,
  mayReview,
  type ReviewData,
  type Submission
} from '../../../../server/src/workflow';

function Changes({ submission, approved }: { submission: Submission; approved: Portfolio }) {
  const { area, proposed } = submission;
  if (area === 'profile')
    return (
      <dl>
        {Object.entries(proposed).map(
          ([key, value]) =>
            typeof value === 'string' &&
            approved[key as keyof Portfolio] !== value && (
              <div key={key} className='border-t py-3'>
                <dt className='font-medium'>{key}</dt>
                <dd>
                  <del className='text-muted-foreground'>
                    {String(approved[key as keyof Portfolio])}
                  </del>{' '}
                  → {value}
                </dd>
              </div>
            )
        )}
      </dl>
    );
  const before = approved[area],
    after = proposed[area];
  const slugs = new Set([...before, ...after].map((entry) => entry.slug));
  return (
    <>
      {[...slugs].map((slug) => {
        const old = before.find((e) => e.slug === slug),
          next = after.find((e) => e.slug === slug);
        if (
          JSON.stringify(old) === JSON.stringify(next) &&
          before.indexOf(old!) === after.indexOf(next!)
        )
          return null;
        return (
          <details key={slug} className='border-t py-3'>
            <summary className='cursor-pointer font-medium'>
              {!next ? 'Delete' : !old ? 'Add' : 'Update'} · {slug}
            </summary>
            <div className='mt-4 grid gap-6 md:grid-cols-2'>
              {[old, next].map((entry, i) => (
                <div key={i} className='min-w-0 space-y-2'>
                  <strong>{i ? 'Proposed' : 'Current'}</strong>
                  {entry ? (
                    <>
                      <div className='max-w-52 overflow-hidden rounded-lg'>
                        <Cover section={area} item={entry} thumbnail />
                      </div>
                      <p>
                        Position {(i ? after : before).indexOf(entry) + 1} ·{' '}
                        {entry.published
                          ? entry.publishAt
                            ? 'Scheduled ' + new Date(entry.publishAt).toLocaleString()
                            : 'Public'
                          : 'Draft'}{' '}
                        · {entry.cover ?? 'Automatic'}
                      </p>
                      <h3 className='text-xl font-semibold'>{entry.title}</h3>
                      <p>
                        {entry.date} {entry.tags}
                      </p>
                      <p>{entry.summary}</p>
                      <p className='whitespace-pre-wrap'>{entry.content}</p>
                      <p>{entry.url}</p>
                      <p>{entry.demo}</p>
                    </>
                  ) : (
                    <p>Absent</p>
                  )}
                </div>
              ))}
            </div>
          </details>
        );
      })}
    </>
  );
}
export function ReviewQueue({ data }: { data: ReviewData }) {
  const { role, email, approved, submissions, history, access } = data;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  function decide(id: string, action: string) {
    if (action === 'withdraw' && !window.confirm('Discard this entire request?')) return;
    start(async () => {
      setError('');
      try {
        const response = await fetch('/api/admin/reviews', {
          method: 'POST',
          headers: { ...applicationHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, action, note: notes[id] })
        });
        if (!response.ok) throw await responseError(response, 'Review failed.');
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Review failed.');
      }
    });
  }
  return (
    <div className='mx-auto w-full max-w-5xl space-y-5 p-5 wrap-anywhere'>
      <div className='flex items-center justify-between gap-2'>
        <h1 className='text-2xl font-semibold'>Reviews</h1>
        <Button variant='outline' disabled={pending} onClick={() => router.refresh()}>
          Refresh
        </Button>
      </div>
      <p className='text-muted-foreground'>
        {role} ·{' '}
        {isAdmin(role)
          ? 'Save directly in the editor, or apply a pending submission here without further review.'
          : 'Editor changes need team lead and manager approval unless an admin applies them directly.'}
      </p>
      {error && (
        <p role='alert' className='text-destructive'>
          {error}
        </p>
      )}
      {!submissions.length && !access.length && (
        <p className='rounded-xl border p-8 text-center'>No open requests</p>
      )}
      {[...submissions, ...access].map((r) => {
        const target = 'target' in r ? r.target : undefined;
        return (
          <section className='bg-card space-y-4 rounded-xl border p-5' key={r.id}>
            <Badge variant='secondary'>
              {r.feedback
                ? 'Changes requested'
                : r.lead
                  ? 'Awaiting manager'
                  : 'Awaiting team lead'}
            </Badge>
            <h2 className='text-lg font-semibold'>
              {'area' in r ? 'Portfolio · ' + r.area : r.target + ' → ' + r.access}
            </h2>
            <p className='text-muted-foreground text-sm'>
              {r.author} · {r.submitted.slice(0, 10)} {r.lead && ' · Lead approved by ' + r.lead}
            </p>
            {r.feedback && <p>{r.feedback}</p>}
            {'area' in r && <Changes submission={r} approved={approved} />}
            {mayReview(role, email, r, target) && (
              <>
                <Textarea
                  aria-label='Feedback'
                  placeholder='Feedback required when returning changes'
                  maxLength={500}
                  value={notes[r.id] ?? ''}
                  onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                />
                <div className='flex flex-wrap gap-2'>
                  <Button disabled={pending} onClick={() => decide(r.id, 'approve')}>
                    {isAdmin(role) || r.lead ? 'Approve and apply' : 'Approve for manager'}
                  </Button>
                  <Button
                    variant='outline'
                    disabled={pending || !notes[r.id]?.trim()}
                    onClick={() => decide(r.id, 'return')}
                  >
                    Request changes
                  </Button>
                </div>
              </>
            )}
            <div className='flex items-center gap-4'>
              {'area' in r && r.author === email && !isAdmin(role) && canEdit(role, r.area) && (
                <Link
                  className='underline'
                  href={r.area === 'profile' ? '/admin' : '/admin/' + r.area}
                >
                  Edit section
                </Link>
              )}
              {(r.author === email || isAdmin(role)) && (
                <Button
                  variant='outline'
                  disabled={pending}
                  onClick={() => decide(r.id, 'withdraw')}
                >
                  Withdraw request
                </Button>
              )}
            </div>
          </section>
        );
      })}
      {history.length > 0 && (
        <>
          <h2 className='text-lg font-medium'>Recent decisions</h2>
          {history.map((h) => (
            <p className='border-t pt-3 text-sm' key={h.at + h.area}>
              {h.at.slice(0, 10)} · {h.area} · {h.decision} · {h.by} for {h.author}
            </p>
          ))}
        </>
      )}
    </div>
  );
}
