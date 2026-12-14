'use client';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import PageContainer from '@/components/layout/page-container';
import { cn } from '@/lib/utils';
import type { Entry, Section } from '../entries';
import type { Portfolio } from '../../../../server/src/portfolio-schema';
import { initial as samples } from '../../../../server/src/portfolio-defaults';
import { usePortfolio } from './use-portfolio';
import { EntryTable } from './entry-table';
import { EntryEditor } from './entry-editor';

export function EntryManager({ initial, section }: { initial: Portfolio; section: Section }) {
  const { site, mutation } = usePortfolio(initial);
  const [editing, setEditing] = useState<Entry | 'new' | null>(null);
  const items = site[section];
  const blog = section === 'blog';
  const missing = samples[section]
    .filter((sample) => !items.some((item) => item.slug === sample.slug))
    .slice(0, 100 - items.length);
  function open(item: Entry | 'new' | null) {
    mutation.reset();
    setEditing(item);
    document.querySelector('[data-slot=page-scroller]')?.scrollTo(0, 0);
  }
  function save(next: Entry[], title?: string) {
    const request = mutation.mutateAsync(
      { ...site, [section]: next },
      { onSuccess: () => open(null) }
    );
    toast.promise(request, {
      loading: blog ? 'Saving posts…' : 'Saving projects…',
      success: {
        message: 'Sent for review',
        description: title ?? 'Awaiting team lead and manager approval.'
      },
      error: (error: Error) => error.message
    });
  }
  if (editing)
    return (
      <EntryEditor
        author={site.name}
        section={section}
        original={editing === 'new' ? undefined : editing}
        items={items}
        error={mutation.error?.message}
        saving={mutation.isPending}
        cancel={() => open(null)}
        save={(entry) =>
          save(
            editing === 'new'
              ? [entry, ...items]
              : items.map((item) => (item === editing ? entry : item)),
            entry.title
          )
        }
        remove={() => save(items.filter((item) => item !== editing))}
      />
    );
  return (
    <PageContainer
      pageTitle={blog ? 'Blog posts' : 'Projects'}
      pageDescription={
        items.length +
        ' total · ' +
        items.filter((item) => item.published).length +
        ' marked for publication · ' +
        items.filter((item) => !item.published).length +
        ' drafts'
      }
      pageHeaderAction={
        <>
          <a
            target='_blank'
            rel='noopener'
            href={'/' + section}
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            View {section} <Icons.externalLink />
          </a>
          {missing.length > 0 && (
            <Button
              variant='outline'
              disabled={mutation.isPending}
              onClick={() =>
                save([...items, ...missing.map((item) => ({ ...item, published: false }))])
              }
            >
              Add sample entries
            </Button>
          )}
          <Button disabled={items.length >= 100 || mutation.isPending} onClick={() => open('new')}>
            <Icons.add />
            {blog ? 'Add post' : 'Add project'}
          </Button>
        </>
      }
    >
      <p className='mb-4 text-sm text-muted-foreground'>
        Working copy · Submitting replaces the pending review for this section. Check{' '}
        <Link className='underline' href='/admin/reviews'>
          Reviews
        </Link>{' '}
        for feedback and approvals.
      </p>
      {mutation.error && (
        <p className='text-destructive mb-3 text-sm' role='alert'>
          {mutation.error.message}
        </p>
      )}
      {items.length >= 100 && (
        <p className='text-muted-foreground mb-3 text-sm'>
          This section has reached its 100-entry limit.
        </p>
      )}
      <EntryTable
        key={site.revision}
        pending={site.pending?.[section] ?? []}
        section={section}
        items={items}
        edit={open}
        saving={mutation.isPending}
        save={save}
      />
    </PageContainer>
  );
}
