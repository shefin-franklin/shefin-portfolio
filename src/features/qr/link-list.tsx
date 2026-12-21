'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Icons } from '@/components/icons';
import { readLinks, unlockLinks, type Destination } from '#shared/qr-payload';

export function LinkList({ token }: { token: string }) {
  if (/^p1-[\w-]{60,2934}$/.test(token)) return <LockedList token={token} />;
  let links: Destination[];
  try {
    links = readLinks(token);
  } catch {
    links = [];
  }
  return <Destinations links={links} />;
}

function LockedList({ token }: { token: string }) {
  const [links, setLinks] = useState<Destination[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (links) return <Destinations links={links} />;
  return (
    <main className='mx-auto grid min-h-dvh max-w-md content-center gap-5 p-6'>
      <Icons.lock />
      <h1 className='text-3xl font-medium tracking-tight'>Protected links</h1>
      <p className='text-muted-foreground text-sm'>
        Use the password shared by the QR creator. Your browser unlocks the list on this device.
      </p>
      <form
        method='post'
        className='grid gap-4'
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          setError('');
          try {
            const password = String(new FormData(event.currentTarget).get('password'));
            setLinks(await unlockLinks(token, password));
          } catch {
            setError('Incorrect password or damaged code.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className='grid gap-2' htmlFor='list-password'>
          List password
          <Input
            id='list-password'
            type='password'
            required
            name='password'
            autoComplete='off'
            maxLength={256}
          />
        </label>
        {error && <p role='alert'>{error}</p>}
        <Button disabled={busy} type='submit'>
          {busy ? 'Unlocking…' : 'Unlock links'}
        </Button>
      </form>
    </main>
  );
}

// Show the actual destination before navigation, even when the label looks like a URL.
export function Destinations({ links }: { links: Destination[] }) {
  return (
    <main className='mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6'>
      <h1 className='text-3xl font-medium tracking-tight'>Choose a link</h1>
      {links.length === 0 ? (
        'Invalid link list. Check the code and try again.'
      ) : (
        <>
          <p className='text-muted-foreground text-sm'>
            These destinations were supplied by the QR creator. Check the address before opening a
            link.
          </p>
          {links.map(({ label, url }, index) => (
            <a
              href={url}
              key={index}
              rel='nofollow ugc noopener noreferrer'
              referrerPolicy='no-referrer'
              className='bg-card hover:bg-muted flex items-center justify-between gap-3 rounded-xl border p-4'
            >
              <span className='min-w-0 wrap-anywhere'>
                <strong className='block text-base' dir='ltr'>
                  {new URL(url).hostname}
                </strong>
                {label && (
                  <span className='block text-sm' dir='auto'>
                    {label}
                  </span>
                )}
                <span className='text-muted-foreground block text-sm' dir='ltr'>
                  {url}
                </span>
              </span>
              <Icons.externalLink size={20} className='shrink-0' />
            </a>
          ))}
        </>
      )}
    </main>
  );
}
