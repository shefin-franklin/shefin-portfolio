'use client';
import { z } from 'zod';
import { useState } from 'react';
import { useStore } from '@tanstack/react-form';
import { useAppForm } from '@/lib/form';
import { Icons } from '@/components/icons';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingButton } from '@/components/ui/loading-button';
import { FieldGroup } from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import { entrySchema } from '../../../../server/src/portfolio-schema';
import { summarize, type Entry, type Section } from '../entries';
import { PostCover } from '../post-cover';
import { Cover } from '../cover';
import { useUnsavedChanges } from './use-portfolio';

type Props = {
  section: Section;
  items: Entry[];
  original?: Entry;
  error?: string;
  saving: boolean;
  cancel: () => void;
  save: (entry: Entry) => void;
  remove: () => void;
};
const empty: Entry = { title: '', slug: '', summary: '', content: '', published: false, url: '' };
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
  const form = useAppForm({
    defaultValues: original ?? empty,
    validators: { onSubmit: schema },
    onSubmit: ({ value }) => save({ ...value, date: value.date || undefined })
  });
  const dirty = useStore(form.store, (state) => state.isDirty);
  const published = useStore(form.store, (state) => state.values.published);
  useUnsavedChanges(dirty);
  function back() {
    if (!dirty || window.confirm('Discard unsaved changes?')) cancel();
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
      <form
        noValidate
        className={
          original
            ? 'flex flex-1 flex-col gap-5'
            : 'flex flex-1 flex-col gap-5 motion-safe:animate-in motion-safe:fade-in-75 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out'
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
          <Card>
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
                  {blog ? (
                    <form.AppField name='date'>
                      {(field) => (
                        <field.TextField
                          label='Post date'
                          type='date'
                          description='Display only. This does not schedule publication.'
                        />
                      )}
                    </form.AppField>
                  ) : (
                    <form.AppField name='cover'>
                      {(field) => (
                        <field.SelectField
                          label='Project illustration'
                          placeholder='Code window'
                          options={[
                            { value: 'code', label: 'Code window' },
                            { value: 'workspace', label: 'Workspace' },
                            { value: 'mail', label: 'Secure email' }
                          ]}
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
                      label='Published'
                      description='Show this entry on your public site after saving.'
                    />
                  )}
                </form.AppField>
              </FieldGroup>
            </CardContent>
          </Card>
        </fieldset>
        {preview && (
          <form.Subscribe selector={(state) => state.values}>
            {(entry) => (
              <Card>
                <CardContent className='mx-auto w-full max-w-3xl space-y-5 py-4 wrap-anywhere'>
                  <p className='text-muted-foreground'>
                    {published ? 'Published' : 'Draft'} · /{section}/{entry.slug}
                  </p>
                  <h2 className='text-3xl font-semibold'>{entry.title || 'Untitled ' + noun}</h2>
                  {blog && (
                    <p>
                      {entry.date} {summarize(entry).minutes} min read
                    </p>
                  )}
                  <p className='text-muted-foreground text-lg'>{entry.summary}</p>
                  <p>{entry.tags}</p>
                  {blog ? (
                    <div className='max-w-xs rounded-xl'>
                      <PostCover slug={entry.slug} title={entry.title} />
                    </div>
                  ) : (
                    <div className='overflow-hidden rounded-xl border [--bg:var(--background)] [--ink:var(--foreground)] [--line:var(--border)] [--panel:var(--card)]'>
                      <Cover kind={entry.cover} />
                    </div>
                  )}
                  <p className='text-base leading-8 whitespace-pre-wrap'>{entry.content}</p>
                </CardContent>
              </Card>
            )}
          </form.Subscribe>
        )}
        <div className='bg-background sticky bottom-0 z-10 mt-auto flex flex-wrap items-center gap-2 border-t py-3'>
          {error && (
            <p role='alert' className='text-destructive w-full text-sm'>
              {error}
            </p>
          )}
          {original && (
            <Button
              type='button'
              variant='destructive'
              disabled={saving}
              onClick={() => {
                if (window.confirm('Permanently delete “' + original.title + '”?')) remove();
              }}
            >
              <Icons.trash />
              Delete
            </Button>
          )}
          <span className='mr-auto text-xs text-muted-foreground'>
            {dirty ? 'Unsaved changes' : ''}
          </span>
          <Button variant='outline' type='button' disabled={saving} onClick={back}>
            Cancel
          </Button>
          <LoadingButton type='submit' loading={saving}>
            {published ? (original?.published ? 'Save changes' : 'Publish ' + noun) : 'Save draft'}
          </LoadingButton>
        </div>
      </form>
    </PageContainer>
  );
}
