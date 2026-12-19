'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
export function Message({ text }: { text: string }) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied.');
    } catch {
      setStatus('Select the text above to copy it.');
    }
  }
  return (
    <main className='mx-auto grid min-h-dvh max-w-2xl content-center gap-5 p-6'>
      <h1 className='text-muted-foreground text-sm'>Text from QR code</h1>
      <p
        className='text-xl leading-relaxed wrap-anywhere whitespace-pre-wrap select-text'
        dir='auto'
      >
        {text}
      </p>
      <div className='flex flex-wrap items-center gap-3'>
        <Button variant='outline' onClick={copy}>
          <Icons.copy />
          Copy text
        </Button>
        <span role='status'>{status}</span>
      </div>
    </main>
  );
}
