'use client';
import { fetchResponse } from '@/lib/http';
import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EntryEditor } from '@/features/portfolio/admin/entry-editor';
import type { Entry, Section } from '@/features/portfolio/entries';

export default function Demo() {
  const [samples, setSamples] = useState<Record<Section, Entry[]>>();
  const [section, select] = useState<Section>('blog');
  const [editing, edit] = useState<Entry>();
  const [error, report] = useState('');
  const [busy, setBusy] = useState(false);
  if (!samples)
    return (
      <main className='mx-auto mt-24 max-w-sm p-5'>
        <form
          className='grid gap-4'
          onSubmit={async (e) => {
            e.preventDefault();
            const code = new FormData(e.currentTarget).get('code');
            setBusy(true);
            report('');
            try {
              const res = await fetchResponse('/api/auth/demo', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code })
              });
              if (res.status >= 500) throw Error();
              if (!res.ok)
                return report(
                  res.status === 429
                    ? 'Too many attempts. Try again later.'
                    : 'Invalid or expired demo code.'
                );
              const data = await res.json();
              if (!Array.isArray(data?.blog) || !Array.isArray(data.projects)) throw Error();
              setSamples(data);
            } catch {
              report('Demo unavailable. Try again later.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <h1 className='text-2xl font-semibold'>Portfolio demo</h1>
          <label htmlFor='demo-code'>
            One-time access code
            <Input
              className='mt-2'
              id='demo-code'
              name='code'
              autoComplete='one-time-code'
              required
              minLength={24}
              maxLength={24}
            />
          </label>
          {error && <p role='alert'>{error}</p>}
          <Button type='submit' disabled={busy}>
            Enter demo
          </Button>
          <Link href='/auth/sign-in'>Back to sign in</Link>
        </form>
      </main>
    );
  return (
    <main className='mx-auto max-w-5xl p-4'>
      <div className='mb-6 flex flex-wrap items-center gap-4 border-b pb-4'>
        <strong>Demo account</strong> Changes stay in this tab until refresh.
        <Button
          variant='outline'
          className='ml-auto'
          onClick={() => {
            if (!window.confirm('Exit the demo and discard all sample edits?')) return;
            edit(undefined);
            select('blog');
            setSamples(undefined);
          }}
        >
          Exit demo
        </Button>
      </div>
      {editing ? (
        <EntryEditor
          demo
          author='Demo author'
          section={section}
          items={samples[section]}
          original={editing}
          saving={false}
          cancel={() => edit(undefined)}
          remove={() => {
            setSamples({ ...samples, [section]: samples[section].filter((i) => i !== editing) });
            edit(undefined);
          }}
          save={(entry) => {
            setSamples({
              ...samples,
              [section]: samples[section].map((i) => (i === editing ? entry : i))
            });
            edit(undefined);
          }}
        />
      ) : (
        <>
          <div className='mb-4 flex gap-2'>
            {(['blog', 'projects'] as const).map((s) => (
              <Button
                key={s}
                variant={s === section ? 'default' : 'outline'}
                onClick={() => select(s)}
              >
                {s === 'blog' ? 'Blog' : 'Projects'}
              </Button>
            ))}
          </div>
          {samples[section].map((item) => (
            <button
              key={item.slug}
              className='block w-full cursor-pointer border-b py-4 text-left hover:underline'
              onClick={() => edit(item)}
            >
              {item.title} →
            </button>
          ))}
          <Button
            className='mt-6'
            variant='outline'
            disabled={samples[section].length >= 100}
            onClick={() =>
              setSamples({
                ...samples,
                [section]: [
                  ...samples[section],
                  {
                    title: 'New draft',
                    slug: 'draft-' + crypto.randomUUID(),
                    summary: 'Sample description',
                    content: '',
                    url: '',
                    published: false
                  }
                ]
              })
            }
          >
            Add sample draft
          </Button>
        </>
      )}
    </main>
  );
}
