import Image from 'next/image';
import { useMemo } from 'react';
import { graphic, defaults } from '#shared/qr-graphics';
import { DownloadCode } from '../shortener/result-code';
import s from './bio.module.css';

export function PageCode({ url }: { url: string }) {
  const code = useMemo(() => graphic(url, defaults), [url]);
  return (
    <div className={s.row}>
      <Image
        unoptimized
        width={108}
        height={108}
        src={code.src}
        alt='QR code for your published page'
      />
      <DownloadCode url={url} disabled={false} />
    </div>
  );
}
