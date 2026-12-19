import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { requestMessage } from '@/lib/http';
import { Button } from '@/components/ui/button';
import { library, pause, revoke, session, type Issued } from './requests';
import s from './studio.module.css';

// Keep credentials in the existing HTTP-only cookie. Recheck on session events,
// on returning to a tab and before exporting advanced artwork.
export function useQrMember() {
  const {
    data: member,
    isError: failed,
    refetch
  } = useQuery({
    queryKey: ['qr-session'],
    queryFn: ({ signal }) => session(signal),
    retry: false,
    gcTime: 0,
    staleTime: 0,
    networkMode: 'always',
    refetchInterval: 60000
  });
  const refresh = async () => {
    const result = await refetch({ cancelRefetch: false });
    return result.isSuccess ? result.data : null;
  };
  useLiveUpdates(member ? '/api/auth/me/updates' : null, refresh, undefined, refresh);
  useEffect(() => {
    const check = () => {
      void refetch({ cancelRefetch: false });
    };
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    return () => {
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
    };
  }, [refetch]);
  return { member, failed, refresh };
}

export function CodeLibrary({
  member,
  codes,
  update
}: {
  member: string;
  codes: Issued[];
  update: (code: Issued) => void;
}) {
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const {
    data,
    refetch,
    error: loadError
  } = useQuery({
    queryKey: ['qr-library', member, page],
    queryFn: () => library(member, page),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 30000,
    retry: false
  });
  const reload = () => {
    setError('');
    void refetch();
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
  function move(next: number) {
    setPage(next);
  }
  return (
    <div role='region' className={s.history} aria-label='My codes'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='text-lg font-medium'>My codes</h2>
        <Button size='sm' variant='outline' disabled={busy} onClick={reload}>
          Refresh
        </Button>
      </div>
      <span className='text-muted-foreground'>
        Active and paused online codes. Save the image or link when you create it. Only this editor
        session can copy the original URL.
      </span>
      {error && <div role='status'>{error}</div>}
      {loadError && <div role='alert'>{requestMessage(loadError, 'Unable to load codes.')}</div>}
      {!data && !error && !loadError && <span role='status'>Loading codes…</span>}
      {data?.items.length === 0 && <span>{page ? 'No more codes.' : 'No active codes yet.'}</span>}
      {data?.items.map((code) => {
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
            <div className='flex flex-wrap gap-2'>
              {local && (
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
      {data && (page > 0 || data.more) && (
        <div className='flex gap-2'>
          <Button variant='outline' disabled={busy || !page} onClick={() => move(page - 1)}>
            Previous
          </Button>
          <Button variant='outline' disabled={busy || !data.more} onClick={() => move(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
