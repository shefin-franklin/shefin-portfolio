'use client';

import { initial as samples } from '../../../server/src/portfolio-defaults';
import { applicationHeaders } from '@/lib/applications';
import { useState, useEffect } from 'react';
import { IconArrowUpRight, IconPlus, IconTrash } from '@tabler/icons-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { Portfolio } from '../../../server/src/portfolio-schema';

type Section = 'profile' | 'projects' | 'blog';
type Entry = Portfolio['blog'][number];
const labels = { profile: 'Profile', projects: 'Projects', blog: 'Blog' } as const;
const fields = {
  name: 'Name',
  bio: 'Introduction',
  college: 'College',
  degree: 'Degree and year',
  github: 'GitHub URL',
  contact: 'Contact link text',
  contactUrl: 'Contact URL or mailto: address'
} as const;
const empty: Entry = { title: '', slug: '', summary: '', content: '', url: '', published: false };

export function PortfolioEditor({ initial }: { initial: Portfolio }) {
  const [site, setSite] = useState(initial);
  const [section, setSection] = useState<Section>('profile');
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState('');
  const items = section === 'profile' ? [] : site[section];
  const missing =
    section === 'profile'
      ? []
      : samples[section]
          .filter((sample) => !items.some((item) => item.slug === sample.slug))
          .slice(0, 100 - items.length);
  const item = items[index];
  const noun = section === 'projects' ? 'project' : 'post';

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function update(change: Partial<Portfolio>) {
    setSite({ ...site, ...change });
    setDirty(true);
    setStatus('');
  }
  function edit(change: Partial<Entry>) {
    update({ [section]: items.map((entry, i) => (i === index ? { ...entry, ...change } : entry)) });
  }
  async function save() {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/portfolio', {
        method: 'PUT',
        headers: { ...applicationHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(site)
      });
      if (res.status === 401 || res.status === 403) {
        setStatus('Admin session required. Sign in again in another tab.');
        return;
      }
      if (res.status === 413) {
        setStatus('Content exceeds the 1 MB limit. Shorten your entries.');
        return;
      }
      const result = await res.json();
      if (!res.ok) {
        setStatus(result.error || 'Check your entries.');
        return;
      }
      setSite(result);
      setStatus('Changes saved.');
      setDirty(false);
    } catch {
      setStatus('Could not save. Check your connection and retry.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className='mx-auto w-full max-w-4xl space-y-6 p-4 md:p-8'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h1 className='text-2xl font-semibold tracking-tight'>Edit portfolio</h1>
        <a
          href='/'
          target='_blank'
          rel='noopener'
          className={buttonVariants({ variant: 'outline' })}
        >
          View site <IconArrowUpRight />
        </a>
      </div>
      <fieldset disabled={saving} className='min-w-0 space-y-5'>
        <div className='flex flex-wrap gap-2'>
          {(Object.keys(labels) as Section[]).map((key) => (
            <Button
              key={key}
              aria-pressed={section === key}
              variant={section === key ? 'default' : 'outline'}
              onClick={() => {
                setSection(key);
                setIndex(0);
              }}
            >
              {labels[key]}
            </Button>
          ))}
        </div>
        <div className='bg-card space-y-5 rounded-xl border p-4 md:p-6'>
          {section === 'profile' ? (
            <div className='grid gap-5 md:grid-cols-2'>
              {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
                <label
                  key={key}
                  className={
                    'grid gap-2 text-sm ' +
                    (['name', 'bio', 'github'].includes(key) ? 'md:col-span-2' : '')
                  }
                >
                  {fields[key]}
                  {key === 'bio' ? (
                    <Textarea value={site.bio} onChange={(e) => update({ bio: e.target.value })} />
                  ) : (
                    <Input value={site[key]} onChange={(e) => update({ [key]: e.target.value })} />
                  )}
                </label>
              ))}
            </div>
          ) : (
            <>
              <div className='flex flex-wrap items-center gap-3'>
                <select
                  aria-label={'Choose ' + noun}
                  className='bg-background min-w-0 flex-1 rounded-lg border p-2 text-sm'
                  disabled={!items.length}
                  value={index}
                  onChange={(e) => setIndex(Number(e.target.value))}
                >
                  {!items.length && <option value={0}>No entries</option>}
                  {items.map((entry, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {entry.title || 'Untitled'} {entry.published ? '' : '(draft)'}
                    </option>
                  ))}
                </select>
                {missing.length > 0 && (
                  <Button
                    variant='outline'
                    onClick={() => {
                      update({ [section]: [...items, ...missing] });
                      setIndex(items.length);
                    }}
                  >
                    Add sample entries
                  </Button>
                )}
                <Button
                  variant='outline'
                  onClick={() => {
                    update({ [section]: [empty, ...items] });
                    setIndex(0);
                  }}
                >
                  <IconPlus />
                  Add {noun}
                </Button>
              </div>
              {item && (
                <>
                  <label htmlFor='entry-title' className='grid gap-2 text-sm'>
                    Title
                    <Input
                      id='entry-title'
                      value={item.title}
                      onChange={(e) => edit({ title: e.target.value })}
                    />
                  </label>
                  <label htmlFor='entry-slug' className='grid gap-2 text-sm'>
                    Custom slug
                    <Input
                      id='entry-slug'
                      value={item.slug}
                      placeholder='my-first-project'
                      onChange={(e) => edit({ slug: e.target.value })}
                    />
                    <span className='text-muted-foreground break-all'>
                      /{section}/{item.slug} · Use lowercase letters, numbers and single hyphens.
                    </span>
                  </label>
                  <label htmlFor='entry-summary' className='grid gap-2 text-sm'>
                    Summary
                    <Textarea
                      id='entry-summary'
                      value={item.summary}
                      onChange={(e) => edit({ summary: e.target.value })}
                    />
                  </label>
                  <div className='grid gap-4 sm:grid-cols-2'>
                    <label htmlFor='entry-tags' className='grid gap-2 text-sm'>
                      {section === 'blog' ? 'Topics' : 'Technologies'} (comma-separated)
                      <Input
                        id='entry-tags'
                        value={item.tags ?? ''}
                        maxLength={180}
                        placeholder={
                          section === 'blog' ? 'Design, Accessibility' : 'Next.js, TypeScript'
                        }
                        onChange={(e) => edit({ tags: e.target.value })}
                      />
                    </label>
                    {section === 'blog' ? (
                      <label htmlFor='entry-date' className='grid gap-2 text-sm'>
                        Post date (optional)
                        <Input
                          type='date'
                          id='entry-date'
                          value={item.date ?? ''}
                          onChange={(e) => edit({ date: e.target.value || undefined })}
                        />
                      </label>
                    ) : (
                      <label htmlFor='entry-demo' className='grid gap-2 text-sm'>
                        Live demo URL (optional)
                        <Input
                          type='url'
                          id='entry-demo'
                          value={item.demo ?? ''}
                          placeholder='https://'
                          onChange={(e) => edit({ demo: e.target.value })}
                        />
                      </label>
                    )}
                  </div>
                  {section === 'projects' && (
                    <label className='grid gap-2 text-sm' htmlFor='entry-cover'>
                      Project illustration
                      <NativeSelect
                        id='entry-cover'
                        value={item.cover ?? 'code'}
                        onChange={(e) => edit({ cover: e.target.value as Entry['cover'] })}
                      >
                        <NativeSelectOption value='code'>Code window</NativeSelectOption>
                        <NativeSelectOption value='workspace'>Workspace</NativeSelectOption>
                        <NativeSelectOption value='mail'>Secure email</NativeSelectOption>
                      </NativeSelect>
                    </label>
                  )}
                  <label htmlFor='entry-content' className='grid gap-2 text-sm'>
                    Content
                    <Textarea
                      className='min-h-48'
                      id='entry-content'
                      value={item.content}
                      onChange={(e) => edit({ content: e.target.value })}
                    />
                  </label>
                  <label htmlFor='entry-url' className='grid gap-2 text-sm'>
                    {section === 'projects' ? 'Project or source URL' : 'Related URL'} (optional)
                    <Input
                      id='entry-url'
                      value={item.url}
                      onChange={(e) => edit({ url: e.target.value })}
                    />
                  </label>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <label className='flex items-center gap-2 text-sm'>
                      <input
                        type='checkbox'
                        checked={item.published}
                        onChange={(e) => edit({ published: e.target.checked })}
                      />
                      Published
                    </label>
                    <Button
                      variant='destructive'
                      onClick={() => {
                        if (window.confirm('Remove this ' + noun + ' on the next save?')) {
                          update({ [section]: items.filter((_, i) => i !== index) });
                          setIndex(0);
                        }
                      }}
                    >
                      <IconTrash />
                      Delete
                    </Button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </fieldset>
      <div className='bg-background sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t py-4'>
        <span role='status' className='text-muted-foreground text-sm'>
          {status || (dirty ? 'Unsaved changes' : 'Only published entries appear on the site.')}
        </span>
        <Button disabled={!dirty || saving} onClick={save}>
          {saving ? 'Saving…' : 'Save all changes'}
        </Button>
      </div>
    </div>
  );
}
