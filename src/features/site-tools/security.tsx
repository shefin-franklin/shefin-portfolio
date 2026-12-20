import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { DeviceList } from '@/features/authentication/account/api';
import {
  FactorActions,
  FactorForm,
  type FactorMode
} from '@/features/authentication/account/factor-form';
import { usePauseDashboardLive } from '@/components/layout/dashboard-live';
import { apiClient } from '@/lib/api-client';
import { Report, Row, date, useChange } from './shared';
export function Security() {
  const [editing, setEditing] = useState<FactorMode>();
  const [codes, setCodes] = useState<string[]>();

  const [changing, setChanging] = useState(false);
  usePauseDashboardLive(changing || !!codes);
  const revoke = useChange();
  if (codes)
    return (
      <div className='space-y-4'>
        <h3 className='font-medium'>Save these single-use recovery codes now</h3>
        <p>
          All sessions have ended. Previous codes no longer work. Store these codes privately. Sign
          in with the next code from your authenticator.
        </p>
        <pre className='rounded-md bg-muted p-4'>{codes.join('\n')}</pre>
        <Link prefetch={false} className='underline' href='/auth/sign-in'>
          I saved my codes. Sign in again
        </Link>
      </div>
    );
  return (
    <Report<DeviceList> path='devices'>
      {({ enabled, configured, sessions, recoveryRemaining, socialOnly }) => (
        <>
          <Row
            title={'Two-factor authentication · ' + (enabled ? 'On' : 'Off')}
            note={
              configured
                ? 'Use an authenticator app and your password. Changing this setting ends other sessions.'
                : 'Set a stable JWT_SECRET on the server to enable setup.'
            }
          />
          {configured &&
            (socialOnly ? (
              <p className='py-4'>
                <Link className='underline' href='/auth/forgot'>
                  Set your first password
                </Link>{' '}
                before enabling two-factor authentication.
              </p>
            ) : editing ? (
              <FactorForm
                mode={editing}
                setChanging={setChanging}
                onRecovery={setCodes}
                send={(body) =>
                  apiClient('/admin/tools/factor', { method: 'POST', body: JSON.stringify(body) })
                }
                cancel={() => setEditing(undefined)}
                onDisabled={() => window.location.reload()}
              />
            ) : (
              <FactorActions
                enabled={enabled}
                recoveryRemaining={recoveryRemaining}
                select={setEditing}
              />
            ))}
          <div className='flex flex-wrap items-center justify-between gap-3 py-4'>
            <h3 className='text-base font-semibold'>Signed-in devices</h3>
            {sessions.some((device) => !device.current) && (
              <Button
                variant='outline'
                disabled={revoke.isPending || changing}
                onClick={() => {
                  if (window.confirm('Sign out all other devices?'))
                    revoke.mutate({
                      path: 'devices/others',
                      method: 'DELETE',
                      message: 'Other devices signed out'
                    });
                }}
              >
                Sign out other devices
              </Button>
            )}
          </div>
          {sessions
            .toSorted((a, b) => Number(b.current) - Number(a.current))
            .map((s) => (
              <Row
                key={s.id}
                title={
                  s.device ||
                  (s.current ? 'This browser' : 'Other session · browser details unavailable')
                }
                note={
                  (s.started ? 'Signed in ' + date(s.started) + ' · ' : '') +
                  'Expires ' +
                  date(s.expires)
                }
              >
                {s.current ? (
                  <Badge variant='secondary'>This session</Badge>
                ) : (
                  <Button
                    disabled={revoke.isPending || changing}
                    variant='outline'
                    onClick={() =>
                      window.confirm('Sign out this device?') &&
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
