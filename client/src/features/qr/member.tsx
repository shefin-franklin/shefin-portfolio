import { useState } from 'react';
import { LabelEditor, useLibrary } from '../tools/library';
import { Icons } from '@/components/icons';
import { requestMessage } from '@/lib/http';
import { Button } from '@/components/ui/button';
import { library, renameCode, pause, revoke, type Issued } from './requests';
import s from './studio.module.css';

export function CodeLibrary({
  member,
  codes,
  update
}: {
  member: string;
  codes: Issued[];
  update: (code: Issued) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useLibrary('qr-library', member, (page, options, signal) =>
    library(member, page, options, signal)
  );
  const reload = () => {
    setError('');
    void list.refetch();
  };
  async function change(id: string, paused?: boolean) {
    if (
      busy ||
      (paused === undefined &&
        !window.confirm('Revoke this QR code permanently? All copies will stop opening.'))
    )
      return;
    setBusy(true);
    setError('');
    try {
      if (paused === undefined) await revoke({ id });
      else await pause(id, paused);
      const local = codes.find((c) => c.id === id);
      if (local) update(paused === undefined ? { ...local, remaining: 0 } : { ...local, paused });
      else reload();
    } catch (e) {
      setError(requestMessage(e, 'Could not update the code.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div role='region' className={s.history} aria-label='My codes'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='text-lg font-medium'>My codes</h2>
        <Button size='sm' variant='outline' disabled={busy || list.loading} onClick={reload}>
          <Icons.refresh /> Refresh
        </Button>
      </div>
      <span className='text-muted-foreground'>
        Active and paused online codes. Save the image or link when you create it. Only this editor
        session can copy the original URL.
      </span>
      {error && <div role='status'>{error}</div>}
      {list.controls}
      {list.status}
      {list.items.map((code) => {
        const local = codes.find((c) => c.id === code.id);
        return (
          <div
            key={code.id}
            className='flex flex-wrap items-center justify-between gap-3 border-t pt-3'
          >
            <div className='min-w-0 wrap-anywhere'>
              <strong>{code.label || 'QR code'}</strong> · {code.paused ? 'Paused' : 'Active'}
              {code.locked ? ' · Password protected' : ''}
              <div className='text-muted-foreground'>
                Created {new Date(code.created).toLocaleString()} · {code.id.slice(0, 8)}
              </div>
              <div>
                {code.opens} {code.opens === 1 ? 'open' : 'opens'} ·{' '}
                {code.remaining === null ? 'Unlimited' : code.remaining + ' remaining'} ·{' '}
                {code.expires ? 'Expires ' + new Date(code.expires).toLocaleString() : 'No expiry'}
              </div>
            </div>
            <div className='flex min-w-0 flex-wrap gap-2'>
              <LabelEditor
                label={code.label}
                disabled={busy}
                refresh={reload}
                save={(previous, label) => renameCode(member, code.id, previous, label)}
              />
              {local && !code.paused && (
                <Button
                  size='sm'
                  variant='outline'
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(local.url);
                      setError('Link copied.');
                    } catch {
                      setError('Clipboard unavailable.');
                    }
                  }}
                >
                  Copy URL
                </Button>
              )}
              <Button
                size='sm'
                variant='outline'
                disabled={busy}
                onClick={() => void change(code.id, !code.paused)}
              >
                {code.paused ? 'Resume' : 'Pause'}
              </Button>
              <Button
                size='sm'
                variant='ghost'
                disabled={busy}
                onClick={() => void change(code.id)}
              >
                Revoke
              </Button>
            </div>
          </div>
        );
      })}
      {list.pagination}
    </div>
  );
}
