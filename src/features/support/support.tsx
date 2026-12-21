'use client';

import dynamic from 'next/dynamic';
import type { Portfolio } from '#shared/portfolio-schema';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { fetchResponse, readJson } from '@/lib/http';
import { useEffect, useState } from 'react';
import { Icons } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';

// Defer the help library and contact form until the visitor asks for support.
// Once loaded, the panel owns the conversation until this page unmounts.
const Panel = dynamic(() => import('./panel'), { ssr: false });

type Settings = Portfolio['support'];
export function Support({
  path,
  settings
}: {
  path: string;
  settings?: Settings & { revision: number };
}) {
  if (!settings) return <StandaloneSupport path={path} />;
  return settings.enabled ? (
    <Widget path={path} ai={settings.ai} revision={settings.revision} />
  ) : null;
}

// Account pages and the API guide don't have a portfolio snapshot. Subscribe
// to revision numbers only, keeping forms and focus intact on each update.
function StandaloneSupport({ path }: { path: string }) {
  const [settings, setSettings] = useState<Settings & { revision: number }>();
  const [revision, refresh] = useState<number>();
  useEffect(() => {
    const request = new AbortController();
    let retry: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const response = await fetchResponse('/api/support', {
          cache: 'no-store',
          credentials: 'omit',
          signal: request.signal
        });
        if (!response.ok) throw Error();
        const data = await readJson<Settings & { revision: number }>(response);
        if (!Number.isSafeInteger(data?.revision) || data.revision < (revision ?? 0)) throw Error();
        if (!request.signal.aborted) setSettings(data);
      } catch {
        if (!request.signal.aborted) retry = setTimeout(read, 15000);
      }
    }
    void read();
    return () => {
      request.abort();
      clearTimeout(retry);
    };
  }, [revision]);
  if (!settings) return null;
  return (
    <>
      <LivePortfolio revision={settings.revision} onRevision={refresh} />
      {settings.enabled && <Widget path={path} ai={settings.ai} revision={settings.revision} />}
    </>
  );
}

function Widget({ path, ai, revision }: { path: string; ai: boolean; revision: number }) {
  const [opened, setOpened] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (value) setOpened(true);
        setOpen(value);
      }}
    >
      <DialogTrigger
        aria-label='Open support chat'
        className={buttonVariants({
          className:
            'fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 size-11 rounded-full p-0 shadow-lg sm:right-6 sm:bottom-6 sm:w-auto sm:gap-2 sm:px-4'
        })}
      >
        <Icons.chat className='size-5' aria-hidden />
        <span className='hidden sm:inline'>Support</span>
      </DialogTrigger>
      {opened && (
        <Panel revision={revision} ai={ai} path={path} open={open} close={() => setOpen(false)} />
      )}
    </Dialog>
  );
}
