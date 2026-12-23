import { LoadingStatus } from '@/components/loading-ring';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useQuery } from '@tanstack/react-query';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { FactorActions, FactorForm, type FactorMode } from './factor-form';
import { requestMessage } from '@/lib/http';
import { authPaths, type Application } from '@/lib/applications';
import { QrKeys } from './qr-keys';
import { Connections } from './connections';
import { AuthForm } from '../auth-form';
import { accountRequest, type DeviceList, type Profile } from './api';
import s from './account.module.css';

const ConfirmDeletion = dynamic(() => import('./confirm-deletion'), {
  loading: () => <LoadingStatus>Loading confirmation…</LoadingStatus>
});

export function Security({
  panel,
  onDeleted,
  application,
  profile,
  refresh,
  setChanging,
  setRecovery
}: {
  onDeleted: (result: { pending: boolean }) => void;
  panel: 'Security' | 'Devices';
  application?: Application;
  profile: Profile;
  refresh: () => void;
  setChanging: (value: boolean) => void;
  setRecovery: (codes: string[]) => void;
}) {
  const { api } = authPaths(application);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState<FactorMode>();
  const devices = useQuery({
    queryKey: ['account', api, 'devices', profile.member],
    queryFn: ({ signal }) => accountRequest<DeviceList>(api + '/devices', 'GET', undefined, signal),
    gcTime: 0,
    staleTime: 0,
    retry: false,
    enabled: !busy
  });
  const data = devices.isError ? undefined : devices.data;
  async function revoke(id: string) {
    if (!window.confirm(id === 'others' ? 'Sign out all other devices?' : 'Sign out this device?'))
      return;
    setBusy(true);
    setError('');
    try {
      await accountRequest(api + '/devices/' + id, 'DELETE');
      refresh();
    } catch (e) {
      setError(requestMessage(e, 'Could not end the session.'));
    } finally {
      setBusy(false);
    }
  }
  if (deleting && profile.canDelete && data)
    return (
      <ConfirmDeletion
        profile={profile}
        application={application}
        factor={data.enabled}
        setChanging={setChanging}
        onDeleted={onDeleted}
        cancel={() => setDeleting(false)}
      />
    );
  const status = devices.isError ? (
    <p role='alert'>
      {requestMessage(devices.error, 'Could not check your sessions.')}{' '}
      <Button variant='outline' onClick={refresh}>
        Retry
      </Button>
    </p>
  ) : !data ? (
    <LoadingStatus>Loading security settings…</LoadingStatus>
  ) : null;
  return (
    <div className={s.profile}>
      {panel === 'Devices' ? (
        <>
          <div>
            <h2>Signed-in devices</h2>
            <p>Sign out any device you don’t recognise.</p>
          </div>
          {status}
          {data?.sessions
            .toSorted((a, b) => Number(b.current) - Number(a.current))
            .map((device) => (
              <div className={s.device} key={device.id}>
                <Icons.laptop size={22} />
                <div>
                  <strong>{device.device || 'Browser session'}</strong>
                  {device.started && <p>Signed in {new Date(device.started).toLocaleString()}</p>}
                  <p>Expires {new Date(device.expires).toLocaleString()}</p>
                </div>
                {device.current ? (
                  <span>This device</span>
                ) : (
                  <Button
                    variant='outline'
                    size='sm'
                    disabled={busy}
                    onClick={() => void revoke(device.id)}
                  >
                    Sign out device
                  </Button>
                )}
              </div>
            ))}
          {data?.sessions.some((device) => !device.current) && (
            <Button
              variant='outline'
              className='justify-self-start'
              disabled={busy}
              onClick={() => void revoke('others')}
            >
              Sign out other devices
            </Button>
          )}
        </>
      ) : (
        <>
          <div>
            <h2>Two-factor authentication{data && (data.enabled ? ' · On' : ' · Off')}</h2>
            <p>Use an authenticator app as a second step when you sign in.</p>
          </div>
          {status}
          {data && !data.configured && (
            <p>Authenticator setup is unavailable. Contact the site owner.</p>
          )}
          {data?.configured &&
            !profile.socialOnly &&
            (editing ? (
              <FactorForm
                mode={editing}
                setChanging={setChanging}
                send={(body) => accountRequest(api + '/factor', 'POST', body)}
                onRecovery={setRecovery}
                onDisabled={() => {
                  setEditing(undefined);
                  refresh();
                }}
                cancel={() => setEditing(undefined)}
              />
            ) : (
              <FactorActions {...data} select={setEditing} />
            ))}
        </>
      )}
      {error && <p role='alert'>{error}</p>}
      {panel === 'Security' && !editing && data && !!profile.providers?.length && (
        <Connections
          profile={profile}
          application={application}
          refresh={refresh}
          factor={data.enabled}
        />
      )}
      {panel === 'Security' && !application && !editing && data && (
        <QrKeys profile={profile} factor={data.enabled} />
      )}
      {panel === 'Security' && !editing && !profile.socialOnly && (
        <div className={s.password}>
          <AuthForm
            mode='password'
            factorEnabled={data?.enabled}
            application={application}
            onPasswordChanged={refresh}
          />
        </div>
      )}
      {panel === 'Security' && !editing && profile.canDelete && data && (
        <section className={s.deletion}>
          <div>
            <h2>Delete account</h2>
            <p>
              Permanently remove your {application?.name ?? 'portfolio'} account and sign out on
              every device.
            </p>
          </div>
          <Button variant='destructive' onClick={() => setDeleting(true)}>
            <Icons.trash /> Delete account
          </Button>
        </section>
      )}
    </div>
  );
}
