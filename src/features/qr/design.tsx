import { useState } from 'react';
import {
  IconChevronDown,
  IconPhotoPlus,
  IconPalette,
  IconAdjustments,
  IconGridDots,
  IconTrash,
  IconCheck
} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { corners, patterns, type Design } from '#shared/qr-graphics';
import { Locked } from './locked';
import { readLogo } from './images';
import s from './studio.module.css';

const sections = {
  Colours: IconPalette,
  'Pattern & corners': IconGridDots,
  'Centre logo': IconPhotoPlus,
  Advanced: IconAdjustments
};
type Group = keyof typeof sections;

function Colour({
  label,
  value,
  change
}: {
  label: string;
  value: string;
  change: (hex: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className={s.colourField}>
      <label htmlFor={'qr-' + label}>{label}</label>
      <div className={s.colour}>
        <input
          type='color'
          value={value}
          aria-label={'Pick ' + label.toLowerCase()}
          onChange={(e) => change(e.target.value)}
        />
        <input
          id={'qr-' + label}
          type='text'
          value={draft ?? value.toUpperCase()}
          spellCheck={false}
          maxLength={7}
          onChange={(e) => {
            const text = e.target.value;
            setDraft(text);
            if (/^#?[a-f\d]{6}$/i.test(text)) change('#' + text.slice(-6));
          }}
          onBlur={() => setDraft(null)}
        />
      </div>
    </div>
  );
}

function Sample({ shape, eye = false }: { shape: string; eye?: boolean }) {
  const radius = shape === 'Square' ? 0 : shape === 'Rounded' ? 3 : 6;
  return (
    <svg viewBox='0 0 30 30' width={26} aria-hidden fill='currentColor'>
      {eye ? (
        <>
          <rect
            x='3'
            y='3'
            width='24'
            height='24'
            rx={radius * 2}
            fill='none'
            stroke='currentColor'
            strokeWidth='4'
          />
          <rect x='9' y='9' width='12' height='12' rx={radius} />
        </>
      ) : (
        [0, 1, 2, 3].map((i) => (
          <rect
            key={i}
            x='1'
            y='1'
            width='12'
            height='12'
            rx={radius}
            transform={`translate(${(i % 2) * 16} ${Math.floor(i / 2) * 16}) ${shape === 'Diamond' ? 'rotate(45 7 7)' : ''}`}
          />
        ))
      )}
    </svg>
  );
}

export function DesignControls({
  advanced,
  design,
  update
}: {
  advanced: boolean;
  design: Design;
  update: (patch: Partial<Design>) => void;
}) {
  const [open, setOpen] = useState<Group | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { ink, paper, pattern, corner, margin, level, logo, logoSize } = design;
  const current = {
    Colours: (
      <span className={s.swatches}>
        <i style={{ background: ink }} />
        <i style={{ background: paper }} />
      </span>
    ),
    'Pattern & corners': pattern + ' · ' + corner,
    'Centre logo': logo ? 'Added' : 'None',
    Advanced: (logo ? 'H' : level) + ' · ' + margin + ' modules'
  };
  function options(group: Group) {
    switch (group) {
      case 'Colours':
        return (
          <>
            <div className={s.pair}>
              {(['ink', 'paper'] as const).map((key) => (
                <Colour
                  key={key}
                  label={key === 'ink' ? 'Foreground' : 'Background'}
                  value={design[key]}
                  change={(value) => update({ [key]: value })}
                />
              ))}
            </div>
            <div className={s.presets}>
              {[
                ['#151515', '#FFFFFF'],
                ['#092F29', '#DCFBEA'],
                ['#25205E', '#E7E3FF'],
                ['#61283A', '#FFE1DA'],
                ['#163F6B', '#E3F1FE'],
                ['#4D3216', '#FFF0BA']
              ].map(([a, b]) => (
                <button
                  type='button'
                  key={a}
                  aria-label={'Use ' + a + ' on ' + b}
                  onClick={() => update({ ink: a, paper: b })}
                  style={{ background: 'linear-gradient(135deg, ' + a + ' 50%, ' + b + ' 50%)' }}
                >
                  {a === ink.toUpperCase() && b === paper.toUpperCase() && <IconCheck size={15} />}
                </button>
              ))}
            </div>
          </>
        );
      case 'Pattern & corners':
        return (
          <>
            <strong>Pattern</strong>
            <div className={s.shapes} role='group' aria-label='Pattern'>
              {patterns.map((value) => (
                <button
                  key={value}
                  type='button'
                  aria-pressed={value === pattern}
                  onClick={() => update({ pattern: value })}
                >
                  <Sample shape={value} />
                  {value}
                </button>
              ))}
            </div>
            <strong>Corners</strong>
            <div className={s.shapes} role='group' aria-label='Corners'>
              {corners.map((value) => (
                <button
                  key={value}
                  type='button'
                  aria-pressed={value === corner}
                  onClick={() => update({ corner: value })}
                >
                  <Sample shape={value} eye />
                  {value}
                </button>
              ))}
            </div>
          </>
        );
      case 'Centre logo':
        return (
          <>
            <label className={s.upload}>
              <IconPhotoPlus size={24} />
              {loading ? 'Preparing image…' : logo ? 'Change logo' : 'Upload logo'}
              <span>PNG, JPEG or WebP · Up to 5 MB</span>
              <input
                type='file'
                accept='image/png,image/jpeg,image/webp'
                disabled={loading}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setLoading(true);
                  setError('');
                  try {
                    update({ logo: await readLogo(file) });
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Unable to load this file.');
                  } finally {
                    setLoading(false);
                  }
                }}
              />
            </label>
            {error && <p role='alert'>{error}</p>}
            {logo && (
              <>
                <label>
                  Logo size · {logoSize}%
                  <input
                    type='range'
                    min={12}
                    max={22}
                    step={2}
                    value={logoSize}
                    onChange={(e) => update({ logoSize: e.target.valueAsNumber })}
                  />
                </label>
                <Button variant='outline' disabled={loading} onClick={() => update({ logo: '' })}>
                  <IconTrash />
                  Remove logo
                </Button>
              </>
            )}
          </>
        );
      case 'Advanced':
        return (
          <>
            <label htmlFor='qr-error-correction'>
              Error correction
              <NativeSelect
                id='qr-error-correction'
                disabled={!!logo}
                value={logo ? 'H' : level}
                onChange={(e) => update({ level: e.target.value as Design['level'] })}
              >
                <NativeSelectOption value='M'>Medium (M)</NativeSelectOption>
                <NativeSelectOption value='Q'>Quartile (Q)</NativeSelectOption>
                <NativeSelectOption value='H'>High (H)</NativeSelectOption>
              </NativeSelect>
            </label>
            <p>
              {logo
                ? 'A logo requires high error correction.'
                : 'Higher correction helps damaged codes scan but can make them denser.'}
            </p>
            <label>
              Quiet zone · {margin} modules
              <input
                type='range'
                min={4}
                max={10}
                value={margin}
                onChange={(e) => update({ margin: e.target.valueAsNumber })}
              />
            </label>
          </>
        );
    }
  }
  return (
    <div className={s.sections}>
      {(Object.keys(sections) as Group[]).map((group) => {
        const Icon = sections[group];
        if (!advanced && group !== 'Colours') {
          const info = {
            'Pattern & corners': [
              'Shapes',
              'Change the dots and corner markers, then check that the design still scans.'
            ],
            'Centre logo': [
              'Upload',
              'Add a PNG, JPEG or WebP and set its size. The image stays on this device.'
            ],
            Advanced: [
              'Correction & margin',
              'Choose the error correction level and the quiet zone around the code.'
            ]
          }[group];
          return (
            <div key={group}>
              <Locked className={s.row} feature={group} description={info[1]}>
                <Icon size={20} stroke={1.65} aria-hidden />
                {group}
                <span>{info[0]}</span>
              </Locked>
            </div>
          );
        }
        return (
          <div key={group}>
            <button
              type='button'
              className={s.row}
              aria-expanded={open === group}
              onClick={() => setOpen(open === group ? null : group)}
            >
              <Icon size={20} stroke={1.65} />
              {group}
              <span>{current[group]}</span>
              <IconChevronDown size={16} />
            </button>
            {open === group && <div className={s.controls}>{options(group)}</div>}
          </div>
        );
      })}
    </div>
  );
}
