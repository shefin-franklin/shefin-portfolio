'use client';
import { signInReturn } from '#shared/bookmarks';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Showcase, BrandMark } from '@/components/showcase/showcase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RequestError, requestMessage } from '@/lib/http';
import { accountRequest } from './account/api';
import s from './auth.module.css';
type Step = {
  confirmation: string;
  next: string;
  link: boolean;
  factor: boolean;
  provider: 'google' | 'github';
  base: string;
};

export default function SocialConfirmation() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const step = useQuery({
    queryKey: ['social-confirmation'],
    queryFn: () => accountRequest<Step>('/api/auth/oauth/pending'),
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false
  });
  const data = step.data;
  const [expired, setExpired] = useState(false);
  const suffix = data?.next ? '?next=' + encodeURIComponent(data.next) : '';
  const provider = data?.provider === 'google' ? 'Google' : 'GitHub';
  async function finish(form: HTMLFormElement) {
    if (busy || !data) return;
    setBusy(true);
    setError('');
    try {
      const { next } = await accountRequest<{ next: string }>('/api/auth/oauth/finish', 'POST', {
        ...Object.fromEntries(new FormData(form)),
        confirmation: data.confirmation
      });
      if (
        !['/admin/overview', '/admin', data.base + '/account'].includes(next) &&
        !signInReturn(next)
      )
        throw Error();
      window.location.replace(next);
    } catch (e) {
      if (e instanceof RequestError && [401, 409].includes(e.status)) setExpired(true);
      setError(requestMessage(e, 'Unable to finish signing in.'));
      setBusy(false);
    }
  }
  return (
    <Showcase auth>
      <main className={s.shell}>
        <div className={s.form}>
          <div className={s.mark}>
            <BrandMark />
          </div>
          <h1>{data?.link && !expired ? 'Connect ' + provider : 'Confirm sign-in'}</h1>
          {data && !expired ? (
            <form
              className={s.confirmation}
              onSubmit={(e) => {
                e.preventDefault();
                void finish(e.currentTarget);
              }}
            >
              <p>
                {data.link
                  ? 'This email already has an account. Confirm your existing password to use ' +
                    provider +
                    ' next time.'
                  : 'Enter your second factor to finish signing in with ' + provider + '.'}
              </p>
              {data.link && (
                <label className='grid gap-2' htmlFor='current'>
                  Account password
                  <Input
                    id='current'
                    type='password'
                    name='password'
                    required
                    autoComplete='current-password'
                    minLength={12}
                    maxLength={128}
                  />
                </label>
              )}
              {data.factor && (
                <label className='grid gap-2' htmlFor='factor'>
                  Authenticator or recovery code
                  <Input
                    id='factor'
                    name='factor'
                    autoComplete='one-time-code'
                    required
                    maxLength={48}
                  />
                </label>
              )}
              {data.link && (
                <Link className='text-sm underline' href={data.base + '/forgot' + suffix}>
                  Forgot password?
                </Link>
              )}
              {error && <div role='alert'>{error}</div>}
              <Button type='submit' disabled={busy}>
                {data.link ? 'Connect and sign in' : 'Sign in'}
              </Button>
            </form>
          ) : (
            <p role='status'>
              {expired
                ? 'Sign-in expired. Start again.'
                : step.isError
                  ? requestMessage(step.error, 'Could not check this sign-in. Please try again.')
                  : 'Checking sign-in…'}
            </p>
          )}
          <p className={s.switch}>
            <Link href={(data?.base ?? '/auth') + '/sign-in' + suffix}>Back to sign in</Link>
          </p>
        </div>
      </main>
    </Showcase>
  );
}
