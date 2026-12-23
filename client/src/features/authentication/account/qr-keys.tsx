import { LoadingStatus } from '@/components/loading-ring';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useAppForm } from '@/lib/form';
import { useExpiry } from '@/features/tools/use-expiry';
import { fetchResponse, requestMessage, responseError, RequestError } from '@/lib/http';
import { accountRequest, type Profile } from './api';
import s from './account.module.css';

type ApiKey = { id: string; name: string; scope: 'images' | 'manage'; expires: string };
const endpoint = '/api/qr/keys';

export function QrKeys({ profile, factor }: { profile: Profile; factor: boolean }) {
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  // The full key is shown once and never placed in the account query cache.
  const [secret, setSecret] = useState('');
  const keys = useQuery({
    queryKey: ['account', '/api/auth', 'qr-keys', profile.member],
    queryFn: ({ signal }) => accountRequest<ApiKey[]>(endpoint, 'GET', undefined, signal),
    gcTime: 0,
    staleTime: 0,
    retry: false
  });

  // Time-based expiry has no live event. Recheck the server when a slot opens.
  useExpiry(keys.data, () => void keys.refetch());

  const form = useAppForm({
    defaultValues: { name: '', scope: 'images', days: 30, password: '', factor: '' },
    onSubmit: async ({ value }) => {
      if (busy) return;
      setBusy(true);
      setError('');
      try {
        const result = await accountRequest<ApiKey & { key: string }>(endpoint, 'POST', {
          ...value,
          member: profile.member
        });
        setSecret(result.key);
        setCreating(false);
        setCopied(false);
        form.reset();
        void keys.refetch();
      } catch (e) {
        if (e instanceof RequestError && e.status === 409) {
          form.reset();
          setCreating(false);
          void keys.refetch();
        }
        setError(
          requestMessage(e, 'Could not create a key. Check your active keys before retrying.')
        );
      } finally {
        setBusy(false);
      }
    }
  });
  async function revoke(key: ApiKey) {
    if (
      busy ||
      !window.confirm(
        'Revoke “' + key.name + '”? Apps using this key will immediately lose access.'
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      const response = await fetchResponse(endpoint + '/' + key.id, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });
      if (!response.ok && response.status !== 404) throw await responseError(response);
      await keys.refetch();
    } catch (e) {
      setError(requestMessage(e, 'Could not revoke this key.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={s.password} id='qr-keys'>
      <div className={s.form}>
        <div>
          <h2>QR API keys</h2>
          <p>
            Create up to five keys for server integrations. Changing your password or two-factor
            settings invalidates them.{' '}
            <Link className='underline' href='/qr/api'>
              API guide
            </Link>
          </p>
        </div>
        {secret ? (
          <>
            <p role='status'>Save this key now. You won’t be able to see it again.</p>
            <code className='block min-w-0 break-all select-all' data-sentry-mask>
              {secret}
            </code>
            <div className={s.row}>
              <Button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(secret);
                    setCopied(true);
                    setError('');
                  } catch {
                    setError('Select the key and copy it manually.');
                  }
                }}
              >
                {copied ? 'Copied' : 'Copy key'}
              </Button>
              <Button
                variant='outline'
                onClick={() => {
                  setSecret('');
                  setError('');
                }}
              >
                Done
              </Button>
            </div>
          </>
        ) : creating ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void form.handleSubmit();
            }}
          >
            <fieldset disabled={busy} className={s.form}>
              <form.AppField name='name'>
                {(field) => (
                  <field.TextField label='Key name' required autoComplete='off' maxLength={48} />
                )}
              </form.AppField>
              <div className={s.row}>
                <form.Field name='scope'>
                  {(field) => (
                    <label htmlFor='qr-key-permission'>
                      Permission
                      <NativeSelect
                        id='qr-key-permission'
                        value={field.state.value}
                        onChange={(e) => field.handleChange(e.target.value)}
                      >
                        <NativeSelectOption value='images'>Images only</NativeSelectOption>
                        <NativeSelectOption value='manage'>Manage codes</NativeSelectOption>
                      </NativeSelect>
                    </label>
                  )}
                </form.Field>
                <form.Field name='days'>
                  {(field) => (
                    <label htmlFor='qr-key-days'>
                      Expires after
                      <NativeSelect
                        id='qr-key-days'
                        value={field.state.value}
                        onChange={(e) => field.handleChange(Number(e.target.value))}
                      >
                        {[7, 30, 90].map((n) => (
                          <NativeSelectOption key={n} value={n}>
                            {n} days
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </label>
                  )}
                </form.Field>
              </div>
              <form.Subscribe selector={(state) => state.values.scope}>
                {(scope) => (
                  <p>
                    {scope === 'images'
                      ? 'Generate direct QR images only.'
                      : 'Generate images and create, list, rename, pause or permanently delete any online code in your account, including codes made in the studio.'}
                  </p>
                )}
              </form.Subscribe>
              <form.AppField name='password'>
                {(field) => (
                  <field.TextField
                    label='Confirm account password'
                    required
                    type='password'
                    autoComplete='current-password'
                    maxLength={128}
                  />
                )}
              </form.AppField>
              {factor && (
                <form.AppField name='factor'>
                  {(field) => (
                    <field.TextField
                      label='Authenticator or recovery code'
                      required
                      autoComplete='one-time-code'
                      maxLength={48}
                    />
                  )}
                </form.AppField>
              )}
              <div className={s.row}>
                <Button type='submit'>Generate key</Button>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => {
                    form.reset();
                    setCreating(false);
                    setError('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </fieldset>
          </form>
        ) : (
          <>
            {keys.isError ? (
              <div className={s.row}>
                <p role='alert'>Could not load your keys.</p>
                <Button variant='outline' onClick={() => void keys.refetch()}>
                  Retry
                </Button>
              </div>
            ) : !keys.data ? (
              <LoadingStatus>Loading keys…</LoadingStatus>
            ) : (
              <>
                {keys.data.map((key) => (
                  <div key={key.id} className={s.device}>
                    <div className='min-w-0 break-all'>
                      <strong>{key.name}</strong>
                      <p>
                        {key.scope === 'images' ? 'Images only' : 'Manage codes'} · Expires{' '}
                        {new Date(key.expires).toLocaleString()}
                      </p>
                    </div>
                    <Button
                      disabled={busy}
                      variant='outline'
                      size='sm'
                      onClick={() => void revoke(key)}
                    >
                      Revoke
                    </Button>
                  </div>
                ))}
                {!profile.verified ? (
                  <p>Verify your email before creating a key.</p>
                ) : profile.socialOnly ? (
                  <p>
                    <Link href='/auth/forgot' className='underline'>
                      Set a password
                    </Link>{' '}
                    before creating a key.
                  </p>
                ) : keys.data.length >= 5 ? (
                  <p>Revoke a key to create another.</p>
                ) : (
                  <Button
                    className='justify-self-start'
                    disabled={busy}
                    variant='outline'
                    onClick={() => {
                      setCreating(true);
                      setError('');
                    }}
                  >
                    Create API key
                  </Button>
                )}
              </>
            )}
          </>
        )}
        {error && <p role='alert'>{error}</p>}
      </div>
    </div>
  );
}
