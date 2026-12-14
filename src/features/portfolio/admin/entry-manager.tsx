'use client';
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
  function save(next: Entry[], notice: string, title?: string) {
    const request = mutation.mutateAsync(
      { ...site, [section]: next },
      { onSuccess: () => open(null) }
    );
    toast.promise(request, {
      loading: blog ? 'Saving posts…' : 'Saving projects…',
      success: { message: notice, description: title },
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
            entry.published ? 'Published changes saved.' : 'Draft saved.',
            entry.title
          )
        }
        remove={() =>
          save(
            items.filter((item) => item !== editing),
            'Entry deleted.'
          )
        }
      />
    );
  return (
    <PageContainer
      pageTitle={blog ? 'Blog posts' : 'Projects'}
      pageDescription={
        items.length +
        ' total · ' +
        items.filter((item) => item.published).length +
        ' published · ' +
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
                save(
                  [...items, ...missing.map((item) => ({ ...item, published: false }))],
                  'Samples added as drafts.'
                )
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
        section={section}
        items={items}
        edit={open}
        saving={mutation.isPending}
        save={save}
      />
    </PageContainer>
  );
}
