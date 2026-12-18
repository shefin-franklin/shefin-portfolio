'use client';
import { fetchResponse } from '@/lib/http';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ListTable } from '@/features/site-tools/list-table';
import PageContainer from '@/components/layout/page-container';
import { isScheduled } from '@/features/portfolio/entries';
import { Cover } from '@/features/portfolio/cover';
import { responseError } from '@/lib/api-client';
import { applicationHeaders } from '@/lib/applications';
import type { Portfolio } from '../../../../server/src/portfolio-schema';
import { changedEntries, type ReviewData, type Submission } from '../../../../server/src/workflow';

function Changes({ submission, approved }: { submission: Submission; approved: Portfolio }) {
  const { area, proposed } = submission;
  if (area === 'profile')
    return (
      <dl>
        {JSON.stringify(approved.socialLinks) !== JSON.stringify(proposed.socialLinks) && (
          <div className='border-t py-3'>
            <dt className='font-medium'>Social links</dt>
            <dd className='break-all'>
              <del className='text-muted-foreground'>
                {approved.socialLinks.map((link) => link.label + ' ' + link.url).join(', ') ||
                  'None'}
              </del>{' '}
              →{' '}
              {proposed.socialLinks.map((link) => link.label + ' ' + link.url).join(', ') || 'None'}
            </dd>
          </div>
        )}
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
  const { approved, submissions } = data;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  function decide(id: string, action: 'approve' | 'withdraw') {
    if (
      !window.confirm(
        action === 'approve'
          ? 'Apply these changes to the portfolio now?'
          : 'Discard this unpublished submission?'
      )
    )
      return;
    start(async () => {
      setError('');
      try {
        const response = await fetchResponse('/api/admin/reviews', {
          method: 'POST',
          headers: { ...applicationHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, action, revision: approved.revision })
        });
        if (!response.ok) throw await responseError(response, 'Could not update this submission.');
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not update this submission.');
      }
    });
  }
  return (
    <PageContainer
      pageTitle='Earlier submissions'
      pageDescription='Unpublished work saved before the switch to direct publishing.'
    >
      {error && (
        <p role='alert' className='text-destructive'>
          {error}
        </p>
      )}
      <ListTable
        label='Submissions'
        primary='Section'
        secondary='Submitted by'
        time='Submitted'
        expand='Compare'
        empty='No earlier submissions remain.'
        items={submissions.map((item) => ({
          id: item.id,
          title: item.area,
          info: item.author,
          at: item.submitted,
          details: (
            <section className='space-y-4'>
              {item.feedback && <p>{item.feedback}</p>}
              <Changes submission={item} approved={approved} />
              <div className='flex flex-wrap gap-2'>
                <Button disabled={pending} onClick={() => decide(item.id, 'approve')}>
                  Apply changes
                </Button>
                <Button
                  variant='outline'
                  disabled={pending}
                  onClick={() => decide(item.id, 'withdraw')}
                >
                  Discard
                </Button>
              </div>
            </section>
          )
        }))}
      />
    </PageContainer>
  );
}
