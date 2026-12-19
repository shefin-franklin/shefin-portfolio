import { Button } from '@/components/ui/button';
import { Cover, automaticCover } from '../cover';
import { summarize, type Entry, type Section } from '../entries';

const illustrations: { label: string; value: Entry['cover'] }[] = [
  { label: 'Automatic', value: undefined },
  { label: 'Default', value: 'default' },
  { label: 'QR code', value: 'qr' },
  { label: 'Cloud', value: 'cloud' },
  { label: 'Database', value: 'database' },
  { label: 'Neural network', value: 'network' },
  { label: 'Orbit', value: 'orbit' },
  { label: 'Mosaic', value: 'tiles' },
  { label: 'Waves', value: 'waves' },
  { label: 'Colour palette', value: 'palette' },
  { label: 'Links', value: 'links' },
  { label: 'Landscape', value: 'landscape' },
  { label: 'Code window', value: 'code' },
  { label: 'Workspace', value: 'workspace' },
  { label: 'Secure email', value: 'mail' }
];

export function CoverPicker({
  entry,
  section,
  select,
  changeVariant
}: {
  entry: Entry;
  section: Section;
  select: (cover: Entry['cover']) => void;
  changeVariant: (variant: number) => void;
}) {
  const item = summarize(entry);
  return (
    <fieldset className='min-w-0'>
      <legend className='mb-3 text-sm font-medium'>Cover illustration</legend>
      <div className='mb-4 overflow-hidden rounded-xl border'>
        <Cover item={item} section={section} />
      </div>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
        <p className='text-muted-foreground text-sm'>
          Suggested illustration ·{' '}
          {illustrations.find((i) => i.value === automaticCover(section, item, item.seed))?.label}
        </p>
        <div className='flex gap-2'>
          {!!item.coverVariant && (
            <Button type='button' variant='ghost' size='sm' onClick={() => changeVariant(0)}>
              Reset variation
            </Button>
          )}
          <Button
            variant='outline'
            size='sm'
            type='button'
            onClick={() => changeVariant(((item.coverVariant ?? 0) + 1) % 10000)}
          >
            New variation
          </Button>
        </div>
      </div>
      <div className='grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5'>
        {illustrations.map(({ label, value }) => (
          <label
            key={label}
            className='relative min-w-0 cursor-pointer rounded-lg border p-1 text-center text-xs has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-2'
          >
            <input
              className='sr-only top-1/2 left-1/2'
              type='radio'
              name='cover'
              value={value ?? 'auto'}
              checked={item.cover === value}
              onChange={() => select(value)}
            />
            <div className='overflow-hidden rounded-md'>
              <Cover thumbnail section={section} item={{ ...item, cover: value }} />
            </div>
            <span className='block py-2'>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
