'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Icons } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';

// Defer the help library and contact form until the visitor asks for support.
// Once loaded, the panel owns the conversation until this page unmounts.
const Panel = dynamic(() => import('./panel'), { ssr: false });

export function Support({ path }: { path: string }) {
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
      {opened && <Panel path={path} open={open} close={() => setOpen(false)} />}
    </Dialog>
  );
}
