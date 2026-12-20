import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useAppForm } from '@/lib/form';
import { authPaths, type Application } from '@/lib/applications';
import { requestMessage } from '@/lib/http';
import { useResendTimer } from '../use-resend-timer';
import { accountRequest, type Profile } from './api';
import s from './account.module.css';

export default function ConfirmDeletion({
  profile,
  application,
  factor,
  cancel,
  onDeleted,
  setChanging
}: {
  profile: Profile;
  application?: Application;
  factor: boolean;
  cancel: () => void;
  onDeleted: (result: { pending: boolean }) => void;
  setChanging: (value: boolean) => void;
}) {
  const { api } = authPaths(application);
  const { member, socialOnly } = profile;
  const [error, setError] = useState('');
  const { seconds, start } = useResendTimer();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  async function sendCode() {
    if (busy || seconds) return;
    setError('');
    setBusy(true);
    try {
      const result = await accountRequest<{ ok: boolean }>(api + '/me/deletion-code', 'POST', {
        member
      });
      if (result?.ok !== true) throw Error('Code delivery not confirmed');
      start();
      setSent(true);
      form.setFieldValue('code', '');
    } catch (e) {
      setError(requestMessage(e, 'Could not send your code.'));
    } finally {
      setBusy(false);
    }
  }

  const form = useAppForm({
    defaultValues: { current: '', code: '', factor: '', confirm: '' },
    onSubmit: async ({ value }) => {
      if (busy || value.confirm !== 'DELETE') return;
      setBusy(true);
      setChanging(true);
      setError('');
      try {
        const result = await accountRequest<{ ok: boolean; pending: boolean }>(
          api + '/me',
          'DELETE',
          {
            member,
            confirm: value.confirm,
            ...(socialOnly ? { code: value.code } : { current: value.current }),
            ...(factor && { factor: value.factor })
          }
        );
        if (result?.ok !== true || typeof result.pending !== 'boolean')
          throw Error('Deletion not confirmed');
        onDeleted(result);
      } catch (e) {
        setError(
          requestMessage(e, 'Could not confirm deletion. Check your account before retrying.')
        );
        setBusy(false);
        setChanging(false);
      }
    }
  });

  return (
    <div className={s.profile}>
      <div>
        <h2 tabIndex={-1} ref={heading}>
          Delete account permanently?
        </h2>
        <p>
          This removes the {application?.name ?? 'portfolio'} profile for{' '}
          <strong>{profile.email}</strong> and signs you out on every device. This cannot be undone.
        </p>
      </div>
      <p>
        {application
          ? 'Your portfolio and other application accounts stay active.'
          : 'Your saved short links and online QR codes will stop working. Your newsletter subscription will end. Direct QR codes and separate app accounts are unaffected.'}{' '}
        <Link
          className='underline'
          href='/privacy-policy#account-deletion'
          target='_blank'
          rel='noopener'
        >
          What data is kept?
        </Link>
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <fieldset className={s.form} disabled={busy}>
          {socialOnly ? (
            <>
              <div className={s.row}>
                <Button type='button' variant='outline' disabled={seconds > 0} onClick={sendCode}>
                  {seconds
                    ? 'Resend in ' + seconds + 's'
                    : sent
                      ? 'Resend code'
                      : 'Email me a deletion code'}
                </Button>
                {sent && <p role='status'>Check your inbox. The code expires in 10 minutes.</p>}
              </div>
              <form.AppField name='code'>
                {(field) => (
                  <field.TextField
                    required
                    label='Email deletion code'
                    inputMode='numeric'
                    autoComplete='one-time-code'
                    pattern='[0-9]{6}'
                    maxLength={6}
                  />
                )}
              </form.AppField>
            </>
          ) : (
            <form.AppField name='current'>
              {(field) => (
                <field.TextField
                  required
                  label='Current password'
                  type='password'
                  autoComplete='current-password'
                  maxLength={128}
                />
              )}
            </form.AppField>
          )}
          {factor && (
            <form.AppField name='factor'>
              {(field) => (
                <field.TextField
                  required
                  label='Authenticator or recovery code'
                  autoComplete='one-time-code'
                  maxLength={48}
                />
              )}
            </form.AppField>
          )}
          <form.AppField name='confirm'>
            {(field) => (
              <field.TextField
                required
                label='Type DELETE to confirm'
                autoComplete='off'
                spellCheck={false}
                autoCapitalize='characters'
                pattern='DELETE'
              />
            )}
          </form.AppField>
          {error && <p role='alert'>{error}</p>}
          <div className={s.row}>
            <Button type='button' variant='outline' onClick={cancel}>
              Cancel
            </Button>
            <form.AppForm>
              <form.Subscribe selector={(state) => state.values.confirm === 'DELETE'}>
                {(confirmed) => (
                  <form.SubmitButton disabled={!confirmed || busy} variant='destructive'>
                    Delete permanently
                  </form.SubmitButton>
                )}
              </form.Subscribe>
            </form.AppForm>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
