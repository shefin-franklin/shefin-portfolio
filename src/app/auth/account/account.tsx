'use client';
import { fetchResponse, readJson, responseError, requestMessage } from '@/lib/http';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { useEffect, useRef, useState } from 'react';
import { authPaths, type Application } from '@/lib/applications';
import { Showcase } from '@/app/showcase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Link from 'next/link';
import { AuthForm } from '../auth-form';

export function Account({ application }: { application?: Application }) {
  const { api, base } = authPaths(application);
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = useRef<() => void>(() => {});
  useLiveUpdates(
    api + '/me/updates',
    () => refresh.current(),
    undefined,
    () => window.location.replace(base + '/sign-in')
  );
  useEffect(() => {
    let current: AbortController | undefined;
    function read() {
      current?.abort();
      const controller = new AbortController();
      current = controller;
      fetchResponse(api + '/me', { cache: 'no-store', signal: controller.signal })
        .then(async (response) => {
          if (response.status === 401) return window.location.replace(base + '/sign-in');
          if (!response.ok) throw await responseError(response);
          const data = await readJson<{ name: string; email: string }>(response);
          if (typeof data?.name !== 'string' || typeof data.email !== 'string') throw Error();
          if (!controller.signal.aborted) setProfile(data);
        })
        .catch((error) => {
          if (!controller.signal.aborted)
            setMessage(requestMessage(error, 'Unable to load your account.'));
        });
    }
    refresh.current = read;
    read();
    return () => current?.abort();
  }, [api, base]);
  async function save(name?: string) {
    setBusy(true);
    try {
      const logout = name === undefined;
      const response = await fetchResponse(api + (logout ? '/logout' : '/me'), {
        method: logout ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      if (response.status === 401) return window.location.replace(base + '/sign-in');
      if (!response.ok) throw await responseError(response);
      const result = await readJson<{ ok?: boolean; name?: string }>(response);
      if (logout && result?.ok === true) return window.location.replace(base + '/sign-in');
      const savedName = result?.name;
      if (logout || typeof savedName !== 'string') throw Error();
      setProfile((current) => current && { ...current, name: savedName });
      setMessage('Name updated.');
    } catch (error) {
      setMessage(requestMessage(error, 'Could not update your account. Try again.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Showcase auth>
      <main className='mx-auto max-w-lg space-y-6 px-6 py-10'>
        <div className='flex items-center justify-between gap-3'>
          <div>
            <p className='text-muted-foreground text-sm wrap-anywhere'>
              {application?.name ?? 'Portfolio'}
            </p>
            <h1 className='text-2xl font-semibold'>My account</h1>
          </div>
          <Button variant='outline' disabled={busy} onClick={() => save()}>
            Sign out
          </Button>
        </div>
        {!application && (
          <div className='flex flex-wrap gap-4'>
            <Link href='/url-shortener' className='inline-block underline underline-offset-4'>
              URL shortener
            </Link>
            <Link href='/qr' className='inline-block underline underline-offset-4'>
              QR code generator
            </Link>
          </div>
        )}
        {profile && (
          <form
            className='space-y-4 border-y py-6'
            onSubmit={(e) => {
              e.preventDefault();
              save(String(new FormData(e.currentTarget).get('name')));
            }}
          >
            <p className='text-sm wrap-anywhere'>{profile.email}</p>
            <label htmlFor='account-name' className='grid gap-2 text-sm'>
              Full name
              <Input
                id='account-name'
                name='name'
                required
                minLength={2}
                maxLength={50}
                defaultValue={profile.name}
              />
            </label>
            <Button disabled={busy} type='submit'>
              Save name
            </Button>
          </form>
        )}
        <div role='status' className='text-muted-foreground text-sm'>
          {message || (!profile ? 'Loading account…' : '')}
        </div>
        {!profile && message && (
          <Button variant='outline' onClick={() => window.location.reload()}>
            Try again
          </Button>
        )}
        {profile && <AuthForm mode='password' application={application} />}
      </main>
    </Showcase>
  );
}
