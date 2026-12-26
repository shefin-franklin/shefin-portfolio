import { Locked } from './locked';
import { RequestError } from '@/lib/http';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import {
  IconCopy,
  IconMaximize,
  IconCircleCheck,
  IconAlertTriangle,
  IconDownload,
  IconQrcode,
  IconExternalLink
} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger, DialogTitle, DialogContent } from '@/components/ui/dialog';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { png, raster, save } from './images';
import type { graphic } from '#shared/qr-graphics';
import s from './studio.module.css';

export type Result =
  | { code: ReturnType<typeof graphic>; value: string; warning: string }
  | { error: string };

// Decode the rendered image, including the logo. Ignore stale results while typing.
function useScanCheck(result: Result, size: number) {
  const [check, setCheck] = useState<{ result: Result; size: number; message: string }>();
  useEffect(() => {
    if ('error' in result || result.warning) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const [ctx, { default: decode }] = await Promise.all([
          raster(result.code.src, size),
          import('jsqr')
        ]);
        if (!active) return;
        const data = ctx.getImageData(0, 0, size, size).data;
        const read = decode(data, size, size, { inversionAttempts: 'dontInvert' });
        setCheck({
          result,
          size,
          message:
            read?.data === result.value
              ? 'Scan verified'
              : 'Scan failed. Try square patterns or a smaller logo.'
        });
      } catch {
        if (active)
          setCheck({ result, size, message: 'Scan check unavailable. Test with a phone.' });
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [result, size]);
  if ('error' in result) return null;
  return (
    result.warning ||
    (check?.result === result && check.size === size ? check.message : 'Checking scan…')
  );
}
function Scan({ status }: { status: string }) {
  const passed = status === 'Scan verified';
  return (
    <div role='status' className={s.status} data-pass={passed}>
      {passed ? (
        <IconCircleCheck size={17} />
      ) : (
        status !== 'Checking scan…' && <IconAlertTriangle size={17} />
      )}
      {status}
    </div>
  );
}

export function Preview({
  result,
  viewer,
  advanced,
  verify
}: {
  result: Result;
  viewer?: string;
  advanced: boolean;
  verify: () => Promise<boolean>;
}) {
  const [format, setFormat] = useState('PNG');
  const [size, setSize] = useState(1024);
  const sizes = [512, 1024, 2048, 4096];
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  const code = 'code' in result ? result.code : null;
  // Bound the scan cost for high-resolution exports. Never export a result
  // that has failed validation or has a visibly unreadable palette.
  const scan = useScanCheck(result, format === 'PNG' ? Math.min(size, 1024) : 1024);
  const blocked =
    !code ||
    busy ||
    (scan !== 'Scan verified' && scan !== 'Scan check unavailable. Test with a phone.');
  async function exportImage(copy: boolean) {
    if (
      !code ||
      blocked ||
      !sizes.includes(size) ||
      (!advanced && size > 1024) ||
      (format !== 'PNG' && !(advanced && format === 'SVG'))
    )
      return;
    setBusy(true);
    setNotice('');
    try {
      if (advanced && !(await verify())) {
        setNotice('Session changed. Please sign in again.');
        return;
      }
      if (copy) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png(code.src, size) })]);
        setNotice('PNG copied to clipboard.');
      } else if (format === 'SVG')
        save(new Blob([code.svg], { type: 'image/svg+xml' }), 'qr-code.svg');
      else save(await png(code.src, size), 'qr-code.png');
    } catch (error) {
      setNotice(
        error instanceof RequestError
          ? error.message
          : copy
            ? 'Copy unavailable. Download the image instead.'
            : 'Could not export. Try a smaller size.'
      );
    } finally {
      setBusy(false);
    }
  }
  const image = code && (
    <Image
      unoptimized
      width={1024}
      height={1024}
      className={s.qr}
      src={code.src}
      alt='Generated QR code'
    />
  );
  return (
    <div className={s.preview}>
      <div className={s.panelHead}>
        <h2>Live preview</h2>
        <Dialog>
          <DialogTrigger
            disabled={!code}
            aria-label='Enlarge preview'
            render={<Button variant='ghost' size='icon' />}
          >
            <IconMaximize />
          </DialogTrigger>
          <DialogContent className='sm:max-w-xl'>
            <DialogTitle>QR code</DialogTitle>
            {image}
          </DialogContent>
        </Dialog>
      </div>
      <div className={s.canvas}>
        {image || (
          <div className={s.empty} role='status'>
            <IconQrcode size={52} stroke={1.4} />
            {'error' in result && result.error}
          </div>
        )}
      </div>
      <div className={s.info}>
        {scan && <Scan status={scan} />}
        {viewer && 'value' in result && (
          <a href={result.value} target='_blank' rel='noopener noreferrer'>
            {viewer} <IconExternalLink size={14} />
          </a>
        )}
      </div>
      {'value' in result && (
        <details>
          <summary className='cursor-pointer text-sm font-medium'>Inspect encoded content</summary>
          <p className='my-2 text-sm'>Keep private details such as Wi-Fi passwords safe.</p>
          <pre className='bg-muted max-h-40 overflow-auto rounded-md p-3 text-xs whitespace-pre-wrap wrap-anywhere'>
            {result.value}
          </pre>
          <Button
            type='button'
            variant='outline'
            className='mt-2'
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(result.value);
                setNotice('Encoded content copied.');
              } catch {
                setNotice('Select and copy the content manually.');
              }
            }}
          >
            Copy encoded content
          </Button>
        </details>
      )}
      <div className={s.export}>
        <label htmlFor='qr-format'>
          Format
          <NativeSelect
            id='qr-format'
            value={format}
            onChange={(e) => {
              setNotice('');
              if (advanced || e.target.value === 'PNG') setFormat(e.target.value);
            }}
          >
            <NativeSelectOption>PNG</NativeSelectOption>
            <NativeSelectOption value='SVG' disabled={!advanced}>
              {advanced ? 'SVG' : 'SVG 🔒'}
            </NativeSelectOption>
          </NativeSelect>
        </label>
        <label htmlFor='qr-size'>
          Size
          <NativeSelect
            id='qr-size'
            disabled={format === 'SVG'}
            value={format === 'SVG' ? 'auto' : size}
            onChange={(e) => {
              const px = Number(e.target.value);
              if (sizes.includes(px) && (advanced || px <= 1024)) setSize(px);
            }}
          >
            {format === 'SVG' ? (
              <NativeSelectOption value='auto'>Scalable</NativeSelectOption>
            ) : (
              sizes.map((px) => (
                <NativeSelectOption value={px} key={px} disabled={!advanced && px > 1024}>
                  {px} × {px}
                  {!advanced && px > 1024 ? ' 🔒' : ''}
                </NativeSelectOption>
              ))
            )}
          </NativeSelect>
        </label>
      </div>
      <div className={s.buttons}>
        <Button size='lg' disabled={blocked} onClick={() => void exportImage(false)}>
          <IconDownload />
          Download {format}
        </Button>
        <Button
          variant='outline'
          size='icon-lg'
          title='Copy PNG'
          aria-label='Copy PNG'
          disabled={blocked}
          onClick={() => void exportImage(true)}
        >
          <IconCopy />
        </Button>
      </div>
      {!advanced && (
        <Locked
          className={s.lockedExport}
          feature='SVG and high-resolution PNG'
          description='Export a scalable SVG or a PNG at 2048 or 4096 pixels. Standard PNGs are available without signing in.'
        >
          SVG · 2048 px · 4096 px
        </Locked>
      )}
      {notice && (
        <div className={s.notice} role='status'>
          {notice}
        </div>
      )}
    </div>
  );
}
