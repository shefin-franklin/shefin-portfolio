import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { requestMessage } from '@/lib/http';

export type FactorMode = 'enable' | 'regenerate' | 'disable';
type Setup = { secret: string; challenge: string };
type Result = Partial<Setup> & { recovery?: string[]; email?: string };

// Both security screens use the same two-step enrollment and one-time code display.
export function FactorForm({
  mode,
  send,
  cancel,
  onDisabled,
  onRecovery,
  setChanging
}: {
  mode: FactorMode;
  send: (body: object) => Promise<Result>;
  cancel: () => void;
  onDisabled: () => void;
  onRecovery: (codes: string[]) => void;
  setChanging?: (busy: boolean) => void;
}) {
  const [setup, setSetup] = useState<Setup>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const disabling = mode === 'disable';
  const action = mode === 'enable' && !setup ? 'start' : mode;
  async function submit(form: HTMLFormElement) {
    if (busy) return;
    setBusy(true);
    setChanging?.(true);
    setError('');
    try {
      const result = await send({
        ...Object.fromEntries(new FormData(form)),
        action,
        challenge: setup?.challenge
      });
      if (action === 'start' && result?.secret && result.challenge)
        setSetup({ secret: result.secret, challenge: result.challenge });
      else if (disabling && typeof result?.email === 'string') onDisabled();
      else if (
        (action === 'enable' || action === 'regenerate') &&
        Array.isArray(result?.recovery) &&
        result.recovery.length &&
        result.recovery.every((code) => typeof code === 'string' && code.length)
      )
        onRecovery(result.recovery);
      else
        setError(
          'The server did not confirm the change. Check your security settings before retrying.'
        );
    } catch (e) {
      setError(requestMessage(e, 'Could not change two-factor authentication.'));
    } finally {
      setBusy(false);
      setChanging?.(false);
    }
  }
  return (
    <form
      className='grid min-w-0 max-w-md grid-cols-1 gap-4 py-4'
      onSubmit={(event) => {
        event.preventDefault();
        void submit(event.currentTarget);
      }}
    >
      <p>
        {disabling
          ? 'Turning off two-factor authentication signs out other devices.'
          : mode === 'regenerate'
            ? 'This replaces all previous recovery codes and signs you out on every device. Save the new codes on the next screen.'
            : 'Enabling two-factor authentication signs you out on every device. Save the recovery codes on the next screen.'}
      </p>
      <label className='grid min-w-0 grid-cols-1 gap-2 font-medium' htmlFor='factor-password'>
        Current password
        <Input
          id='factor-password'
          name='password'
          type='password'
          autoComplete='current-password'
          required
          maxLength={128}
        />
      </label>
      {setup && (
        <p className='grid min-w-0 gap-2'>
          Enter this time-based setup key in your authenticator within ten minutes.
          <code className='block rounded bg-muted p-3 break-all select-all'>{setup.secret}</code>
        </p>
      )}
      {action !== 'start' && (
        <label htmlFor='factor-code' className='grid min-w-0 grid-cols-1 gap-2 font-medium'>
          {disabling ? 'Authenticator or recovery code' : 'Authenticator code'}
          <Input
            id='factor-code'
            name='code'
            autoComplete='one-time-code'
            required
            maxLength={disabling ? 48 : 6}
            {...(!disabling && { pattern: '[0-9]{6}', inputMode: 'numeric' as const })}
          />
        </label>
      )}
      {error && (
        <p role='alert' className='text-destructive'>
          {error}
        </p>
      )}
      <div className='flex flex-wrap gap-2'>
        <Button type='submit' disabled={busy}>
          {disabling
            ? 'Disable two-factor authentication'
            : mode === 'regenerate'
              ? 'Replace recovery codes'
              : setup
                ? 'Verify and enable'
                : 'Get setup key'}
        </Button>
        <Button type='button' disabled={busy} variant='outline' onClick={cancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function FactorActions({
  enabled,
  recoveryRemaining,
  select
}: {
  enabled: boolean;
  recoveryRemaining: number;
  select: (mode: FactorMode) => void;
}) {
  return (
    <div className='grid min-w-0 grid-cols-1 gap-3 py-3'>
      {enabled && (
        <p>
          {recoveryRemaining === 0
            ? 'You have no recovery codes left. Create a new set while you have access to your authenticator.'
            : recoveryRemaining === 1
              ? 'One recovery code left.'
              : recoveryRemaining + ' recovery codes left.'}
        </p>
      )}
      <div className='flex flex-wrap gap-2'>
        {enabled && (
          <Button
            className='h-auto min-h-9 whitespace-normal'
            variant='outline'
            onClick={() => select('regenerate')}
          >
            Replace recovery codes
          </Button>
        )}
        <Button
          className='h-auto min-h-9 whitespace-normal'
          variant='outline'
          onClick={() => select(enabled ? 'disable' : 'enable')}
        >
          {enabled ? 'Turn off two-factor authentication' : 'Set up authenticator'}
        </Button>
      </div>
    </div>
  );
}
