'use client';
import Link from 'next/link';
import { LivePortfolio } from '../live-portfolio';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import PageContainer from '@/components/layout/page-container';
import { cn } from '@/lib/utils';
import { isScheduled, type Entry, type Section } from '../entries';
import type { WorkingCopy } from '#shared/workflow';
import { isGradeProject, gradeProject } from '#shared/grade-project';
import { isShortener, shortenerProject } from '#shared/shortener-project';
import { bioProject, isBioProject } from '#shared/bio-project';
import { isQrProject, qrProject } from '#shared/qr-project';
import { initial as samples } from '#shared/portfolio-defaults';
import { usePortfolio } from './use-portfolio';
import { EntryTable } from './entry-table';
import { EntryEditor } from './entry-editor';

export function EntryManager({
  initial,
  section,
  owner
}: {
  owner: string;
  initial: WorkingCopy;
  section: Section;
}) {
  const { site, mutation, setSite } = usePortfolio(initial);
  const [editing, setEditing] = useState<Entry | 'new' | null>(null);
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
  const supersede = site.conflicts?.[section];
  const items = site[section];
  // Rebase unrelated site updates without replacing the form's original entry reference.
  const latest = initial.revision > site.revision ? initial : site;
  const conflict =
    latest !== site &&
    (latest.conflicts?.[section] !== site.conflicts?.[section] ||
      JSON.stringify(latest[section]) !== JSON.stringify(items));
  const blog = section === 'blog';
  const missing = samples[section]
    .filter(
      (sample) =>
        !items.some(
          (item) =>
            item.slug === sample.slug ||
            (section === 'projects' && sample.slug === gradeProject.slug && isGradeProject(item)) ||
            (section === 'projects' &&
              sample.slug === shortenerProject.slug &&
              isShortener(item)) ||
            (section === 'projects' && sample.slug === bioProject.slug && isBioProject(item)) ||
            (section === 'projects' && sample.slug === qrProject.slug && isQrProject(item))
        )
    )
    .slice(0, 100 - items.length);
  function open(item: Entry | 'new' | null) {
    mutation.reset();
    setEditing(item);
    document.querySelector('[data-slot=page-scroller]')?.scrollTo(0, 0);
  }
  function save(next: Entry[], title?: string) {
    if (conflict) return;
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
      { ...latest, [section]: next, supersede },
      { onSuccess: closeEditor }
    );
    toast.promise(request, {
      loading: blog ? 'Saving posts…' : 'Saving projects…',
      success: { message: 'Changes saved', description: title },
      error: (error: Error) => error.message
    });
  }
  if (editing)
    return (
      <>
        <LivePortfolio revision={latest.revision} />
        <EntryEditor
          conflict={conflict}
          keepDraft={
            editing === 'new' || latest[section].some((item) => item.slug === editing.slug)
              ? () => open(null)
              : undefined
          }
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
      </>
    );
  return (
    <PageContainer
      pageTitle={blog ? 'Blog posts' : 'Projects'}
      pageDescription={
        items.length +
        ' total · ' +
        items.filter((item) => item.published && !isScheduled(item)).length +
        ' published · ' +
        items.filter(isScheduled).length +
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
      <LivePortfolio revision={site.revision} />
      {supersede && (
        <p className='mb-4 text-sm text-muted-foreground'>
          Saving will replace an earlier submission.{' '}
          <Link className='underline' href='/admin/reviews'>
            Compare unpublished changes
          </Link>
        </p>
      )}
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
