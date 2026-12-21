import { useMutation } from '@tanstack/react-query';
import { applicationHeaders } from '@/lib/applications';
import { fetchResponse, readJson, responseError } from '@/lib/http';
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import type { Portfolio } from '#shared/portfolio-schema';

type Settings = Portfolio['support'];

function ModelTest() {
  const test = useMutation({
    mutationFn: async () => {
      const response = await fetchResponse(
        '/api/admin/portfolio/support/test',
        {
          method: 'POST',
          headers: { ...applicationHeaders(), 'Content-Type': 'application/json' },
          body: '{}'
        },
        15000
      );
      if (!response.ok) throw await responseError(response);
      const data = await readJson<{ ok: boolean; elapsed: number }>(response);
      if (data?.ok !== true || !Number.isFinite(data.elapsed))
        throw Error('Could not verify the model response.');
      return data.elapsed;
    }
  });
  return (
    <div className='mt-3 flex flex-wrap items-center gap-2'>
      <Button
        type='button'
        size='sm'
        variant='outline'
        disabled={test.isPending}
        onClick={() => test.mutate()}
      >
        {test.isPending ? 'Testing…' : 'Test connection'}
      </Button>
      {test.isSuccess && (
        <span role='status' className='text-muted-foreground text-xs'>
          Test reply received in {(test.data / 1000).toFixed(1)} s
        </span>
      )}
      {test.isError && (
        <span role='alert' className='text-destructive text-sm'>
          {test.error.message}
        </span>
      )}
    </div>
  );
}
export function SupportSettings({
  model,
  value,
  saving,
  disabled,
  error,
  onChange
}: {
  model?: string | null;
  value?: Settings;
  saving: boolean;
  disabled: boolean;
  error?: string;
  onChange: (next: Settings) => void;
}) {
  return (
    <Card className='mb-5'>
      <CardContent className='space-y-4'>
        <div className='flex items-center gap-4'>
          <span className='bg-muted hidden size-11 shrink-0 place-items-center rounded-lg sm:grid'>
            <Icons.support aria-hidden />
          </span>
          <div className='flex-1 space-y-1'>
            <div className='flex flex-wrap items-center gap-3'>
              <label htmlFor='support-chat' className='font-semibold'>
                Support chatbot
              </label>
              <span role='status' className='bg-muted rounded-full px-2 py-1 text-xs'>
                {saving ? 'Updating…' : value?.enabled ? 'On' : 'Off'}
              </span>
            </div>
            <p id='support-hint' className='text-muted-foreground text-sm'>
              {value
                ? 'Show help topics and the support form on portfolio, tool and account pages. Turning chat off also disables AI replies.'
                : 'Update the portfolio API to manage chat.'}
            </p>
          </div>
          <Switch
            id='support-chat'
            checked={!!value?.enabled}
            disabled={disabled || !value}
            aria-describedby='support-hint'
            onCheckedChange={(enabled) => onChange({ enabled, ai: false })}
          />
        </div>
        {value?.enabled && (
          <div className='flex items-center justify-between gap-4 border-t pt-4'>
            <div className='min-w-0 space-y-1'>
              <label htmlFor='support-ai' className='font-medium text-sm'>
                AI replies
              </label>
              <p id='ai-hint' className='text-muted-foreground text-sm wrap-anywhere'>
                {model ? (
                  <>
                    {model} · Visitors can send a question and topic to the model by choosing Ask
                    AI. Local help stays available.
                  </>
                ) : (
                  <>
                    Local help only. Set SUPPORT_AI_URL on the API server and restart it to connect
                    a model.
                  </>
                )}
              </p>
              {model && <ModelTest key={model} />}
            </div>
            <Switch
              id='support-ai'
              aria-describedby='ai-hint'
              checked={value.ai}
              disabled={disabled || (!model && !value.ai)}
              onCheckedChange={(ai) => onChange({ ...value, ai })}
            />
          </div>
        )}
        {error && (
          <p role='alert' className='text-destructive text-sm'>
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
