import Image from 'next/image';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { graphic, defaults } from '#shared/qr-graphics';
import { png, save } from '../qr/images';
import s from './shortener.module.css';

type Props = { url: string; disabled: boolean };

export function DownloadCode({ url, disabled, compact = false }: { compact?: boolean } & Props) {
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true);
    setError(false);
    try {
      const code = graphic(url, defaults);
      save(await png(code.src, 1024), url.split('/').pop() + '-qr.png');
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        variant='outline'
        size={compact ? 'sm' : 'default'}
        disabled={disabled || busy}
        onClick={download}
      >
        {compact ? <Icons.qrCode /> : <Icons.download />}
        {compact ? 'QR code' : 'Download QR code'}
      </Button>
      {error && <p role='alert'>Couldn’t download the QR code. Try again.</p>}
    </>
  );
}

export function ResultCode({ url, disabled }: Props) {
  const code = useMemo(() => graphic(url, defaults), [url]);
  return (
    <div className={s.code}>
      <Image
        unoptimized
        src={code.src}
        width={208}
        height={208}
        alt='QR code for your short link'
      />
      <DownloadCode url={url} disabled={disabled} />
      <p>The QR code uses the same expiry and click limit.</p>
    </div>
  );
}
