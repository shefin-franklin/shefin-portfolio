'use client';
import { useSyncExternalStore } from 'react';
import { IconArrowUpRight, IconLink } from '@tabler/icons-react';
import { readLinks, type Destination } from '@/features/qr/payload';

function listen(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

// Never follow a scanned URL automatically. Display the actual host even when a label is provided.
export default function Links() {
  const hash = useSyncExternalStore(
    listen,
    () => window.location.hash,
    () => null
  );
  let links: Destination[] | undefined;
  try {
    if (hash !== null) links = readLinks(hash);
  } catch {
    links = [];
  }
  return (
    <main className='mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6'>
      <IconLink size={30} />
      <h1 className='text-3xl font-medium tracking-tight'>Choose a link</h1>
      {!links ? (
        'Loading…'
      ) : links.length === 0 ? (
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
              rel='nofollow noopener noreferrer'
              className='bg-card hover:bg-muted flex items-center justify-between gap-3 rounded-xl border p-4'
            >
              <span className='min-w-0 wrap-anywhere'>
                {label && (
                  <strong className='block font-medium' dir='auto'>
                    {label}
                  </strong>
                )}
                <span className='text-muted-foreground block text-sm' dir='ltr'>
                  {url}
                </span>
              </span>
              <IconArrowUpRight size={20} className='shrink-0' />
            </a>
          ))}
        </>
      )}
    </main>
  );
}
