import { LoadingRing } from '@/components/loading-ring';
import { useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAppForm } from '@/lib/form';
import { requestMessage } from '@/lib/http';
import { Button } from '@/components/ui/button';
import type { UsernameState, BioWorkspace } from '#shared/bio';
import { UsernameField, useUsername } from '@/features/bio/username';
import { accountRequest } from './api';
import s from './account.module.css';

export function AccountUsername({
  member,
  state,
  disabled
}: {
  member: string;
  state: UsernameState;
  disabled: boolean;
}) {
  const client = useQueryClient();
  const [message, setMessage] = useState('');
  const [start, setStart] = useState(state);
  const form = useAppForm({
    defaultValues: { handle: start.handle ?? '' },
    onSubmit: async ({ value }) => {
      if (
        disabled ||
        state.blocked ||
        state.handle !== start.handle ||
        value.handle === start.handle
      )
        return;
      setMessage('');
      try {
        const saved = await accountRequest<BioWorkspace>('/api/bio/me', 'PUT', {
          member,
          // Publishing an unrelated link edit also advances the workspace version.
          version: state.version,
          action: 'rename',
          handle: value.handle
        });
        const latest = {
          handle: saved.handle,
          version: saved.version,
          published: saved.published,
          blocked: saved.blocked
        };
        client.setQueryData(['username', member], latest);
        setStart(latest);
        form.reset({ handle: value.handle });
        setMessage('Username saved.');
      } catch (error) {
        setMessage(requestMessage(error, 'Could not save username.'));
        void client.invalidateQueries({ queryKey: ['username', member] });
        void client.invalidateQueries({ queryKey: ['check-username', member] });
      }
    }
  });
  const handle = useSelector(form.store, (s) => s.values.handle);
  const pending = useSelector(form.store, (s) => s.isSubmitting);
  const check = useUsername(handle, member, start.handle);
  const stale = start.handle !== state.handle && !pending;
  const canSave = check.ok && handle !== start.handle && !stale && !pending;
  return (
    <form
      className={s.username}
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) void form.handleSubmit();
      }}
    >
      <fieldset disabled={disabled || pending || state.blocked}>
        <form.AppField name='handle'>
          {(field) => (
            <UsernameField
              value={field.state.value}
              check={check}
              change={(value) => {
                setMessage('');
                field.handleChange(value);
              }}
            />
          )}
        </form.AppField>
        {stale && !state.blocked ? (
          <Button
            variant='outline'
            type='button'
            onClick={() => {
              setStart(state);
              form.reset({ handle: state.handle ?? '' });
              setMessage('');
            }}
          >
            Load latest username
          </Button>
        ) : (
          <Button variant='outline' type='submit' disabled={!canSave}>
            {pending && <LoadingRing />} Save username
          </Button>
        )}
      </fieldset>
      <p role='status'>
        {message ||
          (state.blocked
            ? 'Username changes are paused during review.'
            : state.published
              ? 'Changing your username redirects old public links to the new address.'
              : 'This reserves your link page address. Your page stays private until you publish it.')}
      </p>
    </form>
  );
}
