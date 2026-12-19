import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { redirectModes, type RedirectMode } from '../../../server/src/shared/short-links';

export const redirectLabels = {
  instant: 'Redirect immediately',
  countdown: 'Redirect after 5 seconds',
  confirm: 'Wait for confirmation'
};
export function RedirectSelect({
  value,
  onChange,
  compact
}: {
  value: RedirectMode;
  onChange: (mode: RedirectMode) => void;
  compact?: boolean;
}) {
  return (
    <label className='min-w-0 text-sm'>
      <span className={compact ? 'sr-only' : ''}>When someone opens this link</span>
      <NativeSelect
        className='max-w-full'
        value={value}
        onChange={(event) => onChange(event.target.value as RedirectMode)}
      >
        {redirectModes.map((mode) => (
          <NativeSelectOption key={mode} value={mode}>
            {redirectLabels[mode]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  );
}
