'use client';
import Link from 'next/link';
import { LivePortfolio } from '../live-portfolio';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import PageContainer from '@/components/layout/page-container';
import { cn } from '@/lib/utils';
import type { Entry, Section } from '../entries';
import type { Portfolio } from '../../../../server/src/portfolio-schema';
import { useSearchParams } from 'next/navigation';
import { usePortfolio } from './use-portfolio';
import { EntryTable } from './entry-table';
import { EntryEditor } from './entry-editor';

export function EntryManager({
  initial,
  section,
  owner
}: {
  owner: string;
  initial: Portfolio;
  section: Section;
}) {
  const { site, mutation, setSite } = usePortfolio(initial);
  const params = useSearchParams();
  const [editing, setEditing] = useState<Entry | 'new' | null>(() => {
    if (site.locked?.[section]) return null;
    const items = site[section];
    if (params.has('create') && items.length < 100) return 'new';
    return items.find((item) => item.slug === params.get('edit')) ?? null;
  });
  // Consume the shortcut once so reload after saving returns to the list.
  useEffect(() => {
    if (params.has('create') || params.has('edit')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('create');
      url.searchParams.delete('edit');
      window.history.replaceState(null, '', url);
    }
  }, [params]);
  const draftKey = editing
    ? 'portfolio-draft:' + owner + ':' + section + ':' + (editing === 'new' ? '@new' : editing.slug)
    : undefined;
  function closeEditor() {
    if (draftKey)
      try {
        sessionStorage.removeItem(draftKey);
      } catch {
        /* Storage may be blocked. */
      }
    open(null);
  }
  const saving = mutation.isPending;
  useEffect(() => {
    if (!editing && !saving && initial.revision > site.revision) setSite(initial);
  }, [editing, saving, initial, site.revision, setSite]);
  const direct = !!site.direct;
  const supersede = site.conflicts?.[section];
  const locked = site.locked?.[section];
  const items = site[section];
  const blog = section === 'blog';
  function open(item: Entry | 'new' | null) {
    mutation.reset();
    setEditing(item);
    document.querySelector('[data-slot=page-scroller]')?.scrollTo(0, 0);
  }
  function save(next: Entry[], title?: string) {
    if (JSON.stringify(next) === JSON.stringify(items)) {
      toast.info('No changes to save.');
      return;
    }
    if (
      supersede &&
      !window.confirm(
        'This save will discard the open ' +
          section +
          ' submission and apply your changes immediately. Continue?'
      )
    )
      return;
    const request = mutation.mutateAsync(
      { ...site, [section]: next, supersede },
      { onSuccess: closeEditor }
    );
    toast.promise(request, {
      loading: blog ? 'Saving posts…' : 'Saving projects…',
      success: (result) => {
        if (!direct && !result.pending?.[section])
          return { message: 'Changes reverted. The review is closed.' };
        return {
          message: direct ? 'Changes saved' : 'Sent for review',
          description: title ?? (direct ? undefined : 'Awaiting team lead and manager approval.')
        };
      },
      error: (error: Error) => error.message
    });
  }
  if (editing)
    return (
      <EntryEditor
        direct={direct}
        author={site.name}
        section={section}
        original={editing === 'new' ? undefined : editing}
        items={items}
        error={mutation.error?.message}
        saving={mutation.isPending}
        cancel={closeEditor}
        draftKey={draftKey}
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
        items.filter((item) => item.published && !item.publishAt).length +
        (direct ? ' published · ' : ' marked for publication · ') +
        items.filter((item) => item.published && item.publishAt).length +
        ' scheduled · ' +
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
          <Button
            disabled={!!locked || items.length >= 100 || mutation.isPending}
            onClick={() => open('new')}
          >
            <Icons.add />
            {blog ? 'Add post' : 'Add project'}
          </Button>
        </>
      }
    >
      <LivePortfolio revision={site.revision} />
      <p className='mb-4 text-sm text-muted-foreground'>
        {direct
          ? supersede
            ? 'A submission is pending in this section. Saving will replace it.'
            : 'Admin changes take effect immediately.'
          : locked
            ? 'Read only · ' + locked + ' has a submission in this section.'
            : 'Working copy · Submitting replaces the pending review for this section.'}{' '}
        <Link className='underline' href='/admin/reviews'>
          Reviews
        </Link>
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
        direct={direct}
        locked={!!locked}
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
