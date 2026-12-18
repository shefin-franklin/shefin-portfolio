import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import type { Portfolio } from '../../../../server/src/portfolio-schema';

type Settings = Portfolio['christmas'];

/** Both switches persist immediately, independently of the profile form. */
export function ChristmasSettings({
  value,
  saving,
  disabled,
  error,
  onChange
}: {
  value?: Settings;
  saving: boolean;
  disabled: boolean;
  error?: string;
  onChange: (settings: Settings) => void;
}) {
  return (
    <Card className='mb-5'>
      <CardContent className='space-y-4'>
        <div className='flex items-center gap-4'>
          <div
            aria-hidden
            className="hidden h-16 w-32 shrink-0 rounded-lg border bg-[#172330] bg-[url('/christmas/village.svg')] bg-contain bg-center bg-no-repeat sm:block"
          />
          <div className='flex-1 space-y-1'>
            <div className='flex flex-wrap items-center gap-3'>
              <label htmlFor='christmas' className='font-semibold'>
                Christmas decorations
              </label>
              <span role='status' className='bg-muted rounded-full px-2 py-1 text-xs'>
                {saving ? 'Updating…' : value?.enabled ? 'On' : 'Off'}
              </span>
            </div>
            <p id='christmas-hint' className='text-muted-foreground text-sm'>
              {value
                ? 'Show hanging stars and a Santa hat across the portfolio, with a snowy village on the homepage. Changes appear immediately.'
                : 'Update the portfolio API to enable decorations.'}
            </p>
          </div>
          <Switch
            id='christmas'
            aria-describedby='christmas-hint'
            checked={!!value?.enabled}
            disabled={disabled || !value}
            onCheckedChange={(enabled) => value && onChange({ ...value, enabled })}
          />
        </div>
        {value?.enabled && (
          <div className='flex items-center justify-between gap-4 border-t pt-4'>
            <div className='space-y-1'>
              <label htmlFor='christmas-snow' className='text-sm font-medium'>
                Snowfall
              </label>
              <p id='snow-hint' className='text-muted-foreground text-sm'>
                Light snow drifts along the edges. It stays still for visitors who prefer reduced
                motion.
              </p>
            </div>
            <Switch
              id='christmas-snow'
              aria-describedby='snow-hint'
              checked={value.snow}
              disabled={disabled}
              onCheckedChange={(snow) => onChange({ ...value, snow })}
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
