'use client';
import { z } from 'zod';
import { useState } from 'react';
import { useSelector } from '@tanstack/react-form';
import { useAppForm } from '@/lib/form';
import { Icons } from '@/components/icons';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingButton } from '@/components/ui/loading-button';
import { FieldGroup } from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import { entrySchema } from '../../../../server/src/portfolio-schema';
import { printKeys, summarize, type Entry, type Section } from '../entries';
import { Detail } from '../detail';
import showcase from '@/app/showcase.module.css';
import { Cover, automaticCover } from '../cover';
import { AiCovers } from './ai-covers';
import { useUnsavedChanges } from './use-portfolio';

const illustrations: { label: string; value: Entry['cover'] }[] = [
  { label: 'Automatic', value: undefined },
  ...printKeys.map((value) => ({ value, label: value[6].toUpperCase() + value.slice(7) })),
  { label: 'Default', value: 'default' },
  { label: 'Trivandrum studio', value: 'studio' },
  { label: 'Cloud', value: 'cloud' },
  { label: 'Database', value: 'database' },
  { label: 'Neural network', value: 'network' },
  { label: 'Orbit', value: 'orbit' },
  { label: 'Mosaic', value: 'tiles' },
  { label: 'Waves', value: 'waves' },
  { label: 'Colour palette', value: 'palette' },
  { label: 'Links', value: 'links' },
  { label: 'Landscape', value: 'landscape' },
  { label: 'Code window', value: 'code' },
  { label: 'Workspace', value: 'workspace' },
  { label: 'Secure email', value: 'mail' }
];

type Props = {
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
  const dirty = useSelector(form.store, (state) => state.isDirty);
  const published = useSelector(form.store, (state) => state.values.published);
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
                  {(values) => {
                    const item = summarize(values);
                    return (
                      <form.Field name='cover'>
                        {(field) => (
                          <fieldset className='min-w-0'>
                            <legend className='mb-3 text-sm font-medium'>Cover illustration</legend>
                            <div className='mb-4 overflow-hidden rounded-xl border'>
                              <Cover item={item} section={section} />
                            </div>
                            {!demo && (
                              <AiCovers
                                section={section}
                                entry={values}
                                select={(id) => form.setFieldValue('coverImage', id)}
                              />
                            )}
                            <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
                              <p className='text-muted-foreground text-sm'>
                                Free automatic match ·{' '}
                                {
                                  illustrations.find(
                                    (i) => i.value === automaticCover(section, item, item.seed)
                                  )?.label
                                }
                              </p>
                              {!item.coverImage && item.cover !== 'studio' && (
                                <div className='flex gap-2'>
                                  {!!item.coverVariant && (
                                    <Button
                                      type='button'
                                      variant='ghost'
                                      size='sm'
                                      onClick={() => form.setFieldValue('coverVariant', 0)}
                                    >
                                      Reset variation
                                    </Button>
                                  )}
                                  <Button
                                    variant='outline'
                                    size='sm'
                                    type='button'
                                    onClick={() =>
                                      form.setFieldValue(
                                        'coverVariant',
                                        ((item.coverVariant ?? 0) + 1) % 10000
                                      )
                                    }
                                  >
                                    New variation
                                  </Button>
                                </div>
                              )}
                            </div>
                            <div className='grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5'>
                              {illustrations.map(({ label, value }) => (
                                <label
                                  key={label}
                                  className='relative min-w-0 cursor-pointer rounded-lg border p-1 text-center text-xs has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-2'
                                >
                                  <input
                                    className='sr-only top-1/2 left-1/2'
                                    type='radio'
                                    name={field.name}
                                    value={value ?? 'auto'}
                                    checked={!item.coverImage && field.state.value === value}
                                    onChange={() => {
                                      form.setFieldValue('coverImage', undefined);
                                      field.handleChange(value);
                                    }}
                                  />
                                  <div className='overflow-hidden rounded-md'>
                                    <Cover
                                      thumbnail
                                      section={section}
                                      item={{ ...item, coverImage: undefined, cover: value }}
                                    />
                                  </div>
                                  <span className='block py-2'>{label}</span>
                                </label>
                              ))}
                            </div>
                          </fieldset>
                        )}
                      </form.Field>
                    );
                  }}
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
                            ? 'Saving updates the site immediately. Turn off to keep this entry private.'
                            : 'Submit for team review before changes go live.'
                      }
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
              <Card className='shrink-0'>
                <CardContent className='mx-auto w-full max-w-3xl space-y-5 py-4 wrap-anywhere'>
                  <p className='text-muted-foreground'>
                    {demo
                      ? 'Demo preview'
                      : published
                        ? direct
                          ? 'Public on save'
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
            {dirty ? 'Unsaved changes' : ''}
          </span>
          <Button variant='outline' type='button' disabled={saving} onClick={back}>
            Cancel
          </Button>
          <LoadingButton type='submit' disabled={!!original && !dirty} loading={saving}>
            {demo
              ? 'Save in demo'
              : direct
                ? published
                  ? original?.published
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
