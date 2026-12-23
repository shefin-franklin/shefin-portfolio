'use client';
import { LoadingRing } from '@/components/loading-ring';
import { useEffect, useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Icons } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { fetchResponse, readJson, responseError, requestMessage } from '@/lib/http';
import { handlePattern, handleHint, maxHandles, type UsernameState } from '#shared/bio';
import s from './username.module.css';

export async function readUsername(member: string, signal: AbortSignal, handle?: string) {
  const params = new URLSearchParams({ member });
  if (handle) params.set('handle', handle);
  const res = await fetchResponse('/api/bio/username?' + params, { signal, cache: 'no-store' });
  if (!res.ok) throw await responseError(res);
  return readJson<UsernameState>(res);
}

// Key each request by both account and candidate so a late response can never
// mark a newer input available. The database still decides who wins a race.
export function useUsername(value: string, member?: string, current?: string) {
  const [settled, setSettled] = useState('');
  const valid = handlePattern.test(value);
  const candidate = valid && current !== value && member ? value : '';
  useEffect(() => {
    const id = setTimeout(() => setSettled(candidate), 300);
    return () => clearTimeout(id);
  }, [candidate]);
  const query = useQuery({
    queryKey: ['check-username', member, candidate],
    queryFn: ({ signal }) => readUsername(member!, signal, candidate),
    enabled: !!candidate && settled === candidate,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchInterval: 15000
  });
  if (!value) return { message: handleHint, ok: false, invalid: false };
  if (!valid) return { message: handleHint, ok: false, invalid: true };
  if (!member)
    return { message: 'Valid format. Sign in to check availability.', ok: true, invalid: false };
  if (current === value) return { message: 'This is your username.', ok: true, invalid: false };
  if (query.error)
    return {
      message: requestMessage(query.error, 'Could not check availability.'),
      ok: false,
      invalid: true,
      retry: () => void query.refetch()
    };
  const status = query.data?.status;
  if (!status || settled !== candidate)
    return { message: 'Checking availability…', checking: true, ok: false, invalid: false };
  const messages = {
    current: 'This is your username.',
    available: 'Username available.',
    taken: 'Username already taken.',
    reserved: 'This username is reserved.',
    limited: 'You’ve used all ' + maxHandles + ' addresses. Choose one of your previous usernames.'
  };
  const ok = status === 'current' || status === 'available';
  return { message: messages[status], ok, invalid: !ok };
}

export function UsernameField({
  value,
  change,
  check,
  host
}: {
  value: string;
  change: (name: string) => void;
  check: ReturnType<typeof useUsername>;
  host?: string;
}) {
  const id = useId();
  return (
    <div className={s.field}>
      <label htmlFor={id}>Username</label>
      <div className={s.address} data-invalid={check.invalid}>
        <span>{host ? host + '/u/' : '@'}</span>
        <Input
          id={id}
          autoCapitalize='none'
          autoComplete='off'
          spellCheck={false}
          value={value}
          placeholder='username'
          maxLength={32}
          aria-describedby={id + '-status'}
          aria-invalid={check.invalid}
          onChange={(e) => change(e.target.value.toLowerCase())}
        />
        {check.checking ? (
          <LoadingRing />
        ) : check.ok ? (
          <Icons.circleCheck size={18} aria-hidden />
        ) : check.invalid ? (
          <Icons.alertCircle size={18} aria-hidden />
        ) : null}
      </div>
      <div className={s.hint} data-invalid={check.invalid} id={id + '-status'} role='status'>
        {check.message}{' '}
        {check.retry && (
          <button type='button' onClick={check.retry}>
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
