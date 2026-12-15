'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ListTable } from '@/features/site-tools/list-table';
import PageContainer from '@/components/layout/page-container';
import { isScheduled } from '@/features/portfolio/entries';
import { Cover } from '@/features/portfolio/cover';
import { responseError } from '@/lib/api-client';
import { applicationHeaders } from '@/lib/applications';
import type { Portfolio } from '../../../../server/src/portfolio-schema';
import {
  isAdmin,
  canEdit,
  changedEntries,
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
  const changed = changedEntries(before, after);
  const slugs = new Set([...before, ...after].map((entry) => entry.slug));
  return (
    <>
      {[...slugs].map((slug) => {
        const old = before.find((e) => e.slug === slug),
          next = after.find((e) => e.slug === slug);
        if (next && !changed.has(slug)) return null;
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
                          ? isScheduled(entry)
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
    <PageContainer
      pageTitle='Reviews'
      pageDescription={
        role +
        ' · ' +
        (isAdmin(role)
          ? 'Review submissions or apply them directly.'
          : 'Editor changes need team lead and manager approval unless an admin applies them directly.')
      }
      pageHeaderAction={
        <Button variant='outline' disabled={pending} onClick={() => router.refresh()}>
          Refresh
        </Button>
      }
    >
      <div className='space-y-6 wrap-anywhere'>
        {error && (
          <p role='alert' className='text-destructive'>
            {error}
          </p>
        )}
        <ListTable
          label='Requests'
          primary='Request'
          secondary='Submitted by'
          state='Status'
          time='Submitted'
          expand='Review'
          filters={['Awaiting team lead', 'Awaiting manager', 'Changes requested']}
          empty='No open requests'
          items={[...submissions, ...access].map((r) => {
            const target = 'target' in r ? r.target : undefined;
            return {
              id: r.id,
              title: 'area' in r ? 'Portfolio · ' + r.area : r.target + ' → ' + r.access,
              info: r.author,
              at: r.submitted,
              status: r.feedback
                ? 'Changes requested'
                : r.lead
                  ? 'Awaiting manager'
                  : 'Awaiting team lead',
              search: r.lead,
              details: (
                <section className='space-y-4'>
                  {r.lead && <p>Lead approved by {r.lead}</p>}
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
                  <div className='flex flex-wrap items-center gap-4'>
                    {'area' in r &&
                      r.author === email &&
                      !isAdmin(role) &&
                      canEdit(role, r.area) && (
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
              )
            };
          })}
        />
        {history.length > 0 && (
          <div className='space-y-3'>
            <h2 className='text-lg font-medium'>Recent decisions</h2>
            <ListTable
              label='Decisions'
              primary='Decision'
              secondary='Reviewed by'
              time='Decided'
              expand='Details'
              items={history.map((h, i) => ({
                id: h.at + h.area + i,
                title: h.decision.split(':')[0],
                subtitle: h.area,
                info: h.by,
                at: h.at,
                search: h.author + ' ' + h.decision,
                details: (
                  <div>
                    <p>{h.decision}</p>
                    <p>Submitted by {h.author}</p>
                    {h.lead && <p>Lead · {h.lead}</p>}
                  </div>
                )
              }))}
            />
          </div>
        )}
      </div>
    </PageContainer>
  );
}
