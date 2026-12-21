'use client';
import { useState } from 'react';
import { WhatsApp } from '@/components/whatsapp';
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';

export function CopyLink() {
  const [message, setMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      setMessage('Link copied');
    } catch {
      setMessage('Copy the URL from your address bar.');
    }
  }
  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Button variant='outline' onClick={copy}>
        <Icons.share aria-hidden />
        Copy link
      </Button>
      <WhatsApp />
      <span role='status' className='text-muted-foreground text-sm'>
        {message}
      </span>
    </div>
  );
}
