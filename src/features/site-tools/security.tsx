import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Report, Row, date, useChange } from './shared';
type Devices = {
  configured: boolean;
  enabled: boolean;
  sessions: { id: string; current: boolean; device?: string; started?: string; expires: string }[];
};
type Challenge = { secret: string; challenge: string };
export function Security() {
  const [setup, setSetup] = useState<Challenge>();
  const [codes, setCodes] = useState<string[]>();
  const factor = useChange<Challenge & { recovery?: string[] }>();
  const revoke = useChange();
  if (codes)
    return (
      <div className='space-y-4'>
        <h3 className='font-medium'>Save these single-use recovery codes now</h3>
        <p>
          All sessions have ended. Store these codes privately. Sign in with the next code from your
          authenticator.
        </p>
        <pre className='rounded-md bg-muted p-4'>{codes.join('\n')}</pre>
        <Link prefetch={false} className='underline' href='/auth/sign-in'>
          I saved my codes. Sign in again
        </Link>
      </div>
    );
  return (
    <Report<Devices> path='devices'>
      {({ enabled, configured, sessions }) => (
        <>
          <Row
            title={'Two-factor authentication · ' + (enabled ? 'On' : 'Off')}
            note={
              configured
                ? 'Use an authenticator app and your password. Changing this setting ends other sessions.'
                : 'Set a stable JWT_SECRET on the server to enable setup.'
            }
          />
          {configured && (
            <form
              className='max-w-md space-y-3 py-5'
              onSubmit={(event) => {
                event.preventDefault();
                const body = Object.fromEntries(new FormData(event.currentTarget));
                const action = enabled ? 'disable' : setup ? 'enable' : 'start';
                factor.mutate(
                  { path: 'factor', body: { ...body, action, challenge: setup?.challenge } },
                  {
                    onSuccess: (result) => {
                      if (enabled) window.location.reload();
                      else if (result.recovery) setCodes(result.recovery);
                      else setSetup(result);
                    }
                  }
                );
              }}
            >
              <label htmlFor='current-password'>
                Current password
                <Input
                  id='current-password'
                  name='password'
                  type='password'
                  autoComplete='current-password'
                  required
                />
              </label>
              {setup && (
                <p className='my-3'>
                  Enter this setup key in your authenticator as a time-based account within ten
                  minutes.
                  <code className='block rounded bg-muted p-3 select-all'>{setup.secret}</code>
                </p>
              )}
              {(enabled || setup) && (
                <label htmlFor='factor-code' className='block'>
                  {enabled ? 'Authenticator or recovery code' : 'Six-digit code'}
                  <Input id='factor-code' name='code' required autoComplete='one-time-code' />
                </label>
              )}
              <Button type='submit' disabled={factor.isPending}>
                {enabled
                  ? 'Disable two-factor authentication'
                  : setup
                    ? 'Verify and enable'
                    : 'Set up authenticator'}
              </Button>
              {setup && (
                <Button
                  className='ml-2'
                  variant='ghost'
                  type='button'
                  onClick={() => setSetup(undefined)}
                >
                  Cancel
                </Button>
              )}
            </form>
          )}
          <h3 className='pt-5 pb-2 text-base font-semibold'>Signed-in devices</h3>
          {sessions.map((s) => (
            <Row
              key={s.id}
              title={s.device || 'Unknown device'}
              note={(s.started ? date(s.started) + ' · ' : '') + 'Expires ' + date(s.expires)}
            >
              {s.current ? (
                'This session'
              ) : (
                <Button
                  disabled={revoke.isPending}
                  variant='outline'
                  onClick={() =>
                    revoke.mutate({
                      path: 'devices/' + s.id,
                      method: 'DELETE',
                      message: 'Session revoked'
                    })
                  }
                >
                  Revoke
                </Button>
              )}
            </Row>
          ))}
        </>
      )}
    </Report>
  );
}
