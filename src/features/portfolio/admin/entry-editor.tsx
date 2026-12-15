'use client';
import { z } from 'zod';
import { Input } from '@/components/ui/input';
import { localTime } from '@/features/site-tools/shared';
import { useEffect, useState } from 'react';
import { useSelector } from '@tanstack/react-form';
import { useAppForm } from '@/lib/form';
import { Icons } from '@/components/icons';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingButton } from '@/components/ui/loading-button';
import { FieldGroup } from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import { entrySchema, illustrationSchema } from '../../../../server/src/portfolio-schema';
import { isScheduled, type Entry, type Section } from '../entries';
import { Detail } from '../detail';
import showcase from '@/app/showcase.module.css';
import { CoverPicker } from './cover-picker';
import { useUnsavedChanges } from './use-portfolio';

type Props = {
  draftKey?: string;
  conflict?: boolean;
  keepDraft?: () => void;
  direct?: boolean;
  demo?: boolean;
  author: string;
  section: Section;
  items: Entry[];
  original?: Entry;
  error?: string;
  saving: boolean;
  cancel: () => void;
  save: (entry: Entry) => void;
  remove: () => void;
};
const empty: Entry = {
  cover: undefined,
  title: '',
  slug: '',
  summary: '',
  content: '',
  published: false,
  url: ''
};
function slugify(title: string) {
  return title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 100)
    .replace(/^-|-$/g, '');
}

export function EntryEditor({
  draftKey,
  conflict = false,
  keepDraft,
  direct = false,
  demo = false,
  author,
  section,
  items,
  original,
  error,
  saving,
  cancel,
  save,
  remove
}: Props) {
  const blog = section === 'blog';
  const noun = blog ? 'post' : 'project';
  const [preview, setPreview] = useState(false);
  const [custom, setCustom] = useState(!!original);
  const schema = entrySchema.extend({
    cover: illustrationSchema.optional(),
    date: entrySchema.shape.date.or(z.literal('')),
    slug: z
      .string()
      .trim()
      .max(100)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, digits and single hyphens.')
      .refine(
        (slug) => !items.some((item) => item !== original && item.slug === slug),
        'This slug is already in use.'
      )
  });
  const [restored, setRestored] = useState<Entry>();
  const form = useAppForm({
    defaultValues: restored ?? original ?? empty,
    validators: { onSubmit: schema },
    // TanStack validates with Zod but passes the original field values to onSubmit.
    onSubmit: ({ value }) => {
      const entry = schema.parse(value);
      const scheduled = isScheduled(entry);
      if (
        entry.published &&
        entry.publishAt &&
        !scheduled &&
        !window.confirm(
          'That publication time has passed. Clear the schedule and publish ' +
            (direct ? 'now?' : 'after approval?')
        )
      )
        return;
      save({
        ...entry,
        publishAt: scheduled ? entry.publishAt : undefined,
        date: entry.date || undefined
      });
    }
  });
  const [backup, setBackup] = useState<Entry | undefined>(() => {
    try {
      const stored = draftKey && sessionStorage.getItem(draftKey);
      if (stored)
        return entrySchema
          .extend({
            title: z.string(),
            slug: z.string(),
            summary: z.string(),
            content: z.string(),
            url: z.string(),
            demo: z.string().optional(),
            date: z.string().optional()
          })
          .parse(JSON.parse(stored));
    } catch {
      /* An old draft can become incompatible after a schema change. */
    }
  });

  const [failed, setFailed] = useState(false);
  const values = useSelector(form.store, (state) => state.values);
  const dirty = useSelector(form.store, (state) => state.isDirty) || !!restored;
  useEffect(() => {
    if (!dirty || !draftKey || backup) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(values));
    } catch {
      queueMicrotask(() => setFailed(true));
    }
  }, [dirty, draftKey, values, backup]);
  const published = useSelector(form.store, (state) => state.values.published);
  useUnsavedChanges(dirty);
  const canKeepDraft = dirty && !!draftKey && !failed && keepDraft;
  function back() {
    if ((!dirty && !backup) || window.confirm('Discard unsaved changes?')) cancel();
  }
  return (
    <PageContainer
      pageTitle={(original ? 'Edit ' : 'New ') + noun}
      pageDescription={
        original?.title ?? (blog ? 'Write a new blog post.' : 'Share a project on your portfolio.')
      }
      pageHeaderAction={
        <>
          <Button variant='outline' disabled={saving} onClick={back}>
            <Icons.chevronLeft />
            {blog ? 'All posts' : 'All projects'}
          </Button>
          <Button variant='outline' onClick={() => setPreview(!preview)}>
            {preview ? <Icons.edit /> : <Icons.page />}
            {preview ? 'Continue editing' : 'Preview'}
          </Button>
        </>
      }
    >
      {backup && (
        <div className='mb-4 flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm'>
          <span className='mr-auto'>Unfinished draft · {backup.title || 'Untitled'}</span>
          <Button
            onClick={() => {
              form.reset(backup);
              setRestored(backup);
              setCustom(true);
              setBackup(undefined);
            }}
          >
            Recover draft
          </Button>
          <Button
            variant='outline'
            onClick={() => {
              try {
                if (draftKey) sessionStorage.removeItem(draftKey);
              } catch {
                /* Storage is unavailable. */
              }
              setBackup(undefined);
            }}
          >
            Discard draft
          </Button>
        </div>
      )}
      <form
        hidden={!!backup}
        noValidate
        className={
          original
            ? 'flex min-w-0 flex-none flex-col gap-5'
            : 'flex min-w-0 flex-none flex-col gap-5 motion-safe:animate-in motion-safe:fade-in-75 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out'
        }
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setPreview(false);
          void form.handleSubmit().then(() => {
            requestAnimationFrame(() =>
              document.querySelector<HTMLElement>('form [aria-invalid=true]')?.focus()
            );
          });
        }}
      >
        <fieldset disabled={saving} className='min-w-0' hidden={preview}>
          <Card className='shrink-0'>
            <CardHeader>
              <CardTitle className='text-xl font-semibold'>
                {blog ? 'Post details' : 'Project details'}
              </CardTitle>
              <CardDescription>The title and summary appear in the public listing.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <div className='grid gap-5 md:grid-cols-2'>
                  <form.AppField
                    name='title'
                    listeners={{
                      onChange: ({ value }) => {
                        if (!custom) form.setFieldValue('slug', slugify(value));
                      }
                    }}
                  >
                    {(field) => (
                      <field.TextField
                        label='Title'
                        required
                        maxLength={160}
                        placeholder={blog ? 'Post title' : 'Project name'}
                      />
                    )}
                  </form.AppField>
                  <form.AppField name='slug'>
                    {(field) => (
                      <field.TextField
                        label='Custom slug'
                        required
                        maxLength={100}
                        placeholder='my-first-entry'
                        onInput={() => setCustom(true)}
                        description={'/' + section + '/' + (field.state.value || '…')}
                      />
                    )}
                  </form.AppField>
                </div>
                <form.AppField name='summary'>
                  {(field) => (
                    <field.TextareaField
                      label='Summary'
                      required
                      showCount
                      maxLength={500}
                      placeholder='A short introduction for the listing.'
                    />
                  )}
                </form.AppField>
                <form.Subscribe selector={(state) => state.values}>
                  {(entry) => (
                    <CoverPicker
                      entry={entry}
                      section={section}
                      select={(cover) => form.setFieldValue('cover', cover)}
                      changeVariant={(variant) => form.setFieldValue('coverVariant', variant)}
                    />
                  )}
                </form.Subscribe>
                <Separator />
                <div>
                  <h2 className='text-base font-semibold'>
                    {blog ? 'Article' : 'Project overview'}
                  </h2>
                  <p className='text-muted-foreground mt-1'>Use a blank line between paragraphs.</p>
                </div>
                <form.AppField name='content'>
                  {(field) => (
                    <field.TextareaField
                      label='Content'
                      maxLength={50000}
                      showCount
                      className='min-h-64 leading-7'
                      placeholder={
                        blog
                          ? 'Start writing…'
                          : 'Describe the problem, your approach and the result…'
                      }
                    />
                  )}
                </form.AppField>
                <Separator />
                <div>
                  <h2 className='text-base font-semibold'>Publishing</h2>
                  <p className='text-muted-foreground mt-1'>
                    Separate tags with commas. Links must start with http:// or https://.
                  </p>
                </div>
                <div className='grid gap-5 md:grid-cols-2'>
                  <form.AppField name='tags'>
                    {(field) => (
                      <field.TextField
                        label={blog ? 'Topics' : 'Technologies'}
                        maxLength={180}
                        placeholder={blog ? 'Design, Accessibility' : 'Next.js, TypeScript'}
                      />
                    )}
                  </form.AppField>
                  {blog && (
                    <form.AppField name='date'>
                      {(field) => (
                        <field.TextField
                          label='Post date'
                          type='date'
                          description='Display only. This does not schedule publication.'
                        />
                      )}
                    </form.AppField>
                  )}
                  <form.AppField name='url'>
                    {(field) => (
                      <field.TextField
                        label={blog ? 'Related URL' : 'Project or source URL'}
                        type='url'
                        placeholder='https://'
                      />
                    )}
                  </form.AppField>
                  {!blog && (
                    <form.AppField name='demo'>
                      {(field) => (
                        <field.TextField label='Live demo URL' type='url' placeholder='https://' />
                      )}
                    </form.AppField>
                  )}
                </div>
                <form.AppField name='published'>
                  {(field) => (
                    <field.SwitchField
                      label={
                        demo ? 'Published in demo' : direct ? 'Published' : 'Publish after approval'
                      }
                      description={
                        demo
                          ? 'Changes are local to this demo.'
                          : direct
                            ? 'Publish now or choose a later time. Turn off to keep this entry private.'
                            : 'Submit for team review before changes go live.'
                      }
                    />
                  )}
                </form.AppField>
                {published && !demo && (
                  <form.Field name='publishAt'>
                    {(field) => (
                      <label htmlFor='publish-at' className='grid gap-2 text-sm'>
                        Publish at (local time)
                        <Input
                          id='publish-at'
                          type='datetime-local'
                          value={localTime(field.state.value)}
                          max='9999-12-31T23:59'
                          onChange={(event) => {
                            if (event.target.validity.rangeOverflow) return;
                            const value = event.target.value;
                            field.handleChange(value ? new Date(value).toISOString() : undefined);
                          }}
                        />
                        <span className='text-muted-foreground'>
                          Leave blank to publish {direct ? 'on save' : 'after approval'}. A future
                          time hides this entry until then.
                        </span>
                      </label>
                    )}
                  </form.Field>
                )}
              </FieldGroup>
            </CardContent>
          </Card>
        </fieldset>
        {preview && (
          <form.Subscribe selector={(state) => state.values}>
            {(entry) => (
              <Card className='shrink-0'>
                <CardContent className='mx-auto w-full max-w-3xl space-y-5 py-4 wrap-anywhere'>
                  <p className='text-muted-foreground'>
                    {demo
                      ? 'Demo preview'
                      : published
                        ? direct
                          ? isScheduled(entry)
                            ? 'Scheduled · ' + new Date(entry.publishAt).toLocaleString()
                            : 'Public on save'
                          : 'Proposed for publication'
                        : 'Draft'}{' '}
                    · /{section}/{entry.slug}
                  </p>
                  <div className={showcase.showcase} style={{ minHeight: 0 }}>
                    <Detail
                      section={section}
                      author={author}
                      items={[]}
                      preview
                      item={{
                        ...entry,
                        title: entry.title || 'Untitled ' + noun,
                        date: entrySchema.shape.date.safeParse(entry.date).data
                      }}
                    />
                  </div>
                </CardContent>
              </Card>
            )}
          </form.Subscribe>
        )}
        <div className='bg-background sticky bottom-0 z-20 mt-auto flex flex-wrap items-center gap-2 border-t py-3'>
          {conflict ? (
            <div role='alert' className='w-full text-sm'>
              This section changed while you were editing.{' '}
              {canKeepDraft ? (
                <Button type='button' variant='link' className='px-0' onClick={canKeepDraft}>
                  Keep draft and load latest list
                </Button>
              ) : dirty ? (
                'Copy your edits before returning to the list.'
              ) : (
                'Return to the list to load the latest version.'
              )}
            </div>
          ) : (
            error && (
              <p role='alert' className='text-destructive w-full text-sm'>
                {error}
              </p>
            )
          )}
          {original && (
            <Button
              type='button'
              variant='destructive'
              disabled={saving || conflict}
              onClick={() => {
                if (
                  window.confirm(
                    (demo
                      ? 'Delete from demo: “'
                      : direct
                        ? 'Delete immediately: “'
                        : 'Request deletion of “') +
                      original.title +
                      '”?'
                  )
                )
                  remove();
              }}
            >
              <Icons.trash />
              Delete
            </Button>
          )}
          <span className='mr-auto text-xs text-muted-foreground'>
            {dirty ? (draftKey && !failed ? 'Draft saved in this tab' : 'Unsaved changes') : ''}
          </span>
          <Button variant='outline' type='button' disabled={saving} onClick={back}>
            Cancel
          </Button>
          <LoadingButton
            type='submit'
            disabled={conflict || (!!original && !dirty)}
            loading={saving}
          >
            {demo
              ? 'Save in demo'
              : direct
                ? published
                  ? isScheduled(values)
                    ? 'Schedule publication'
                    : original?.published
                      ? 'Save changes'
                      : 'Publish now'
                  : original?.published
                    ? 'Move to drafts'
                    : 'Save draft'
                : 'Submit for review'}
          </LoadingButton>
        </div>
      </form>
    </PageContainer>
  );
}
