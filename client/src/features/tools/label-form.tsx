import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAppForm } from '@/lib/form';
import { requestMessage } from '@/lib/http';
import { labelLimit } from '#shared/tool-library';

export default function LabelForm({
  previous,
  submit,
  close
}: {
  previous: string;
  submit: (label: string) => Promise<void>;
  close: () => void;
}) {
  const [error, setError] = useState('');
  const name = 'label-' + useId();
  const form = useAppForm({
    defaultValues: { [name]: previous },
    onSubmit: async ({ value }) => {
      try {
        await submit(value[name].trim());
      } catch (e) {
        setError(requestMessage(e, 'Could not save the label.'));
      }
    }
  });
  return (
    <form
      className='grid w-full min-w-0 grid-cols-1 gap-2'
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.AppField
        name={name}
        children={(field) => (
          <field.TextField
            label='Private label'
            maxLength={labelLimit}
            placeholder='Leave blank to remove'
            autoComplete='off'
          />
        )}
      />
      {error && <span role='alert'>{error}</span>}
      <form.Subscribe
        selector={(state) => [state.isSubmitting, state.values[name].trim() === previous] as const}
      >
        {([busy, unchanged]) => (
          <div className='flex flex-wrap gap-2'>
            <Button size='sm' type='submit' disabled={busy || unchanged}>
              Save label
            </Button>
            <Button size='sm' type='button' variant='outline' disabled={busy} onClick={close}>
              Cancel
            </Button>
          </div>
        )}
      </form.Subscribe>
    </form>
  );
}
