import { useState } from 'react';
import Link from 'next/link';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { authPaths, type Application } from '@/lib/applications';
import { requestMessage } from '@/lib/http';
import { accountRequest, type Profile } from './api';
import s from './account.module.css';

export function Connections({
  profile,
  application,
  refresh,
  factor
}: {
  profile: Profile;
  application?: Application;
  refresh: () => void;
  factor: boolean;
}) {
  const { base, api } = authPaths(application);
  const [selected, select] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function remove(form: HTMLFormElement) {
    setBusy(true);
    setError('');
    try {
      await accountRequest(api + '/oauth/disconnect', 'POST', {
        provider: selected,
        ...Object.fromEntries(new FormData(form))
      });
      select('');
      refresh();
    } catch (e) {
      setError(requestMessage(e, 'Could not disconnect the provider.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={s.form}>
      <h2>Connected accounts</h2>
      {profile.providers?.map((id) => (
        <div className={s.connection} key={id}>
          <strong>
            {id === 'google' ? <Icons.google /> : <Icons.github />}
            {id === 'google' ? 'Google' : 'GitHub'}
          </strong>
          {!profile.socialOnly && (
            <Button
              variant='outline'
              size='sm'
              disabled={busy}
              onClick={() => {
                select(id);
                setError('');
              }}
            >
              Disconnect
            </Button>
          )}
        </div>
      ))}
      {profile.socialOnly && (
        <p>
          Use{' '}
          <Link href={base + '/forgot'} className='underline'>
            password reset
          </Link>{' '}
          to set your first password before enabling two-factor authentication or disconnecting a
          provider.
        </p>
      )}
      {selected && profile.providers?.includes(selected) && (
        <form
          key={selected}
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault();
            void remove(e.currentTarget);
          }}
        >
          <p>
            Disconnecting {selected === 'google' ? 'Google' : 'GitHub'} signs out other devices.
          </p>
          <label htmlFor='disconnect-password'>
            Current password
            <Input
              id='disconnect-password'
              type='password'
              name='current'
              required
              autoComplete='current-password'
            />
          </label>
          {factor && (
            <label htmlFor='disconnect-code'>
              Authenticator or recovery code
              <Input id='disconnect-code' name='factor' required autoComplete='one-time-code' />
            </label>
          )}
          {error && <p role='alert'>{error}</p>}
          <div className={s.row}>
            <Button type='submit' disabled={busy}>
              Confirm disconnect
            </Button>
            <Button type='button' variant='outline' disabled={busy} onClick={() => select('')}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
