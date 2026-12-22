import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { WhatsApp } from '@/components/whatsapp';
import { versionedShareUrl } from './preview-url';
import s from './bio.module.css';

export function Sharing({ url, revision }: { url: string; revision?: number }) {
  const [message, setMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Copied');
    } catch {
      setMessage('Copy this address manually: ' + url);
    }
  }
  return (
    <div className={s.row}>
      <Button size='sm' variant='outline' onClick={copy}>
        <Icons.copy />
        Copy link
      </Button>
      <WhatsApp url={versionedShareUrl(url, revision)} />
      <span role='status'>{message}</span>
    </div>
  );
}
