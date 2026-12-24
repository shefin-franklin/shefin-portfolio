import { Icons } from '@/components/icons';
import {
  dimensions,
  formats,
  full,
  nativeSize,
  presets,
  rotate,
  tones,
  valid,
  validLimit,
  type Size,
  type Settings,
  type Output
} from './model';
import s from './studio.module.css';

type Props = { edit: Settings; update: (patch: Partial<Settings>, group?: string) => void };
export function Slider({
  label,
  value,
  min = 0,
  max = 100,
  unit = '',
  set
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  unit?: string;
  set: (n: number) => void;
}) {
  return (
    <label className={s.slider}>
      <span>
        {label}
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input
        type='range'
        aria-label={label}
        value={value}
        min={min}
        max={max}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
function Color({
  label,
  value,
  set
}: {
  label: string;
  value: string;
  set: (color: string) => void;
}) {
  return (
    <label className={s.color}>
      <input type='color' value={value} onChange={(e) => set(e.target.value)} />
      {label}
      <b>{value.toUpperCase()}</b>
    </label>
  );
}
export function Resize({
  source,
  edit: e,
  update,
  crop
}: { source: Size; crop: () => void } & Props) {
  const { ratio } = e;
  const auto = dimensions(source, { ...e, size: null, percent: 100 });
  const size = dimensions(source, e);
  const native = nativeSize(source, e);
  function resize(key: keyof Size, n: number) {
    const other = key === 'width' ? 'height' : 'width';
    const linked =
      ratio && n ? Math.max(1, Math.round(key === 'width' ? n / ratio : n * ratio)) : size[other];
    update({ percent: 100, size: { [key]: n, [other]: linked } as Size }, key);
  }
  function turn(by: number) {
    update(rotate(e, by));
  }
  return (
    <>
      <div className={s.row}>
        <button onClick={crop}>
          <Icons.crop size={17} />
          Select crop
        </button>
        {e.crop !== full && (
          <button
            onClick={() => {
              update({ crop: full, size: null, percent: 100, ratio: null });
            }}
          >
            Uncrop
          </button>
        )}
        <div className={s.group}>
          <button aria-label='Rotate left' title='Rotate left' onClick={() => turn(-1)}>
            <Icons.rotateLeft size={18} />
          </button>
          <button aria-label='Rotate right' title='Rotate right' onClick={() => turn(1)}>
            <Icons.rotateRight size={18} />
          </button>
          <button
            aria-label='Flip horizontally'
            aria-pressed={e.flipX}
            title='Flip horizontally'
            onClick={() => update({ flipX: !e.flipX, x: 100 - e.x })}
          >
            <Icons.flipHorizontal size={18} />
          </button>
          <button
            aria-label='Flip vertically'
            aria-pressed={e.flipY}
            title='Flip vertically'
            onClick={() => update({ flipY: !e.flipY, y: 100 - e.y })}
          >
            <Icons.flipVertical size={18} />
          </button>
        </div>
      </div>
      <label>
        Output size
        <select
          value={
            e.percent !== 100
              ? 'relative'
              : e.size
                ? String(presets.findIndex(([, w, h]) => w === size.width && h === size.height))
                : 'auto'
          }
          onChange={(event) => {
            const v = event.target.value;

            if (v === 'auto')
              update({ size: null, percent: 100, ratio: null, zoom: 100, x: 50, y: 50 });
            else if (v !== '-1') {
              const [, width, height] = presets[+v];
              update({
                size: { width, height },
                ratio: null,
                percent: 100,
                x: 50,
                y: 50,
                zoom: 100,
                mode: 'fill'
              });
            }
          }}
        >
          <option value='auto'>
            Auto · {auto.width} × {auto.height}
          </option>
          {e.percent !== 100 && (
            <option value='relative' disabled>
              {e.percent}% · {size.width} × {size.height}
            </option>
          )}
          {presets.map(([name, w, h], i) => (
            <option key={name} value={i}>
              {name} · {w} × {h}
            </option>
          ))}
          <option value='-1' disabled>
            Custom
          </option>
        </select>
      </label>
      <div className={s.pair}>
        {(['width', 'height'] as const).map((k) => (
          <label key={k}>
            {k === 'width' ? 'Width' : 'Height'} (px)
            <input
              type='number'
              min='1'
              max='8192'
              value={size[k] || ''}
              onChange={(event) => resize(k, +event.target.value)}
            />
          </label>
        ))}
      </div>
      <div className={s.row}>
        <label className={s.check}>
          <input
            type='checkbox'
            disabled={!valid(size)}
            checked={!!ratio}
            onChange={(event) =>
              update({ ratio: event.target.checked ? size.width / size.height : null })
            }
          />
          Lock ratio
        </label>
        <div className={s.group}>
          {[25, 50, 100].map((p) => (
            <button
              key={p}
              aria-pressed={!e.size && e.percent === p}
              onClick={() => update({ size: null, ratio: null, percent: p })}
            >
              {p === 100 ? 'Auto' : p + '%'}
            </button>
          ))}
        </div>
      </div>
      {!valid(size) ? (
        <p className={s.error}>Use 1–8192 px per side and up to 16 megapixels.</p>
      ) : !e.size &&
        e.percent === 100 &&
        (size.width !== native.width || size.height !== native.height) ? (
        <p>Auto size has been reduced to fit the output limit.</p>
      ) : null}
      <div className={s.segment}>
        {(['fill', 'fit', 'stretch'] as const).map((m) => (
          <button
            key={m}
            aria-pressed={m === e.mode}
            onClick={() => update({ mode: m, zoom: 100, x: 50, y: 50 })}
          >
            {m === 'fill' ? 'Fill' : m === 'fit' ? 'Fit' : 'Stretch'}
          </button>
        ))}
      </div>
      {e.mode === 'fill' && (
        <Slider
          label='Zoom'
          min={100}
          max={400}
          value={e.zoom}
          unit='%'
          set={(zoom) => update({ zoom }, 'zoom')}
        />
      )}
      {e.mode !== 'stretch' && (
        <details>
          <summary>Position in frame</summary>
          <div className={s.stack}>
            <Slider label='Horizontal' value={e.x} set={(x) => update({ x }, 'x')} />
            <Slider label='Vertical' value={e.y} set={(y) => update({ y }, 'y')} />
            <button onClick={() => update({ x: 50, y: 50, zoom: 100 })}>Center image</button>
          </div>
        </details>
      )}
    </>
  );
}
export function Adjust({ edit: e, update, pick }: { pick: () => void } & Props) {
  return (
    <>
      <div className={s.filters}>
        {Object.entries(tones).map(([name, tone]) => (
          <button
            key={name}
            aria-pressed={Object.entries(tone).every(
              ([key, value]) => e[key as keyof typeof tone] === value
            )}
            onClick={() => update(tone)}
          >
            {name}
          </button>
        ))}
      </div>
      {(['brightness', 'contrast', 'saturation', 'warmth'] as const).map((key) => (
        <Slider
          key={key}
          label={key[0].toUpperCase() + key.slice(1)}
          min={key === 'warmth' ? -80 : 0}
          max={key === 'warmth' ? 80 : 200}
          unit={key === 'warmth' ? '' : '%'}
          value={e[key]}
          set={(n) => update({ [key]: n }, key)}
        />
      ))}
      <label className={s.check}>
        <input
          type='checkbox'
          checked={e.cutout}
          onChange={(event) => update({ cutout: event.target.checked })}
        />
        Remove background color
      </label>
      {e.cutout && (
        <>
          <p>
            All matching colors become transparent, including inside the subject. Choose PNG or WebP
            to keep transparency.
          </p>
          <Color
            label='Remove'
            value={e.keyColor}
            set={(keyColor) => update({ keyColor }, 'keyColor')}
          />
          <button onClick={pick}>
            <Icons.picker size={17} />
            Pick from original
          </button>
          <Slider
            label='Tolerance'
            value={e.tolerance}
            max={180}
            set={(tolerance) => update({ tolerance }, 'tolerance')}
          />
          <Slider
            label='Softness'
            value={e.softness}
            max={60}
            set={(softness) => update({ softness }, 'softness')}
          />
        </>
      )}
    </>
  );
}
export function Mark({ edit: e, update }: Props) {
  return (
    <>
      <label>
        Watermark text
        <input
          value={e.text}
          placeholder='© Your name'
          maxLength={100}
          onChange={(event) => update({ text: event.target.value }, 'text')}
        />
      </label>
      <Color label='Text color' value={e.ink} set={(ink) => update({ ink }, 'ink')} />
      <Slider
        label='Text size'
        value={e.fontSize}
        min={1}
        max={30}
        unit='%'
        set={(fontSize) => update({ fontSize }, 'fontSize')}
      />
      <Slider
        label='Opacity'
        value={e.opacity}
        min={1}
        unit='%'
        set={(opacity) => update({ opacity }, 'opacity')}
      />
      <div className={s.row}>
        <strong>Placement</strong>
        <div className={s.positions}>
          {[
            'Top left',
            'Top center',
            'Top right',
            'Middle left',
            'Center',
            'Middle right',
            'Bottom left',
            'Bottom center',
            'Bottom right'
          ].map((p, i) => (
            <button
              key={p}
              title={p}
              aria-label={p}
              aria-pressed={e.position === i}
              onClick={() => update({ position: i })}
            >
              <span />
            </button>
          ))}
        </div>
      </div>
      <label className={s.check}>
        <input
          type='checkbox'
          checked={e.shadow}
          onChange={(event) => update({ shadow: event.target.checked })}
        />
        Text shadow
      </label>
      <button disabled={!e.text} onClick={() => update({ text: '' })}>
        Remove watermark
      </button>
    </>
  );
}
export function OutputSettings({
  edit: e,
  update,
  out,
  set
}: { out: Output; set: (out: Output) => void } & Props) {
  return (
    <>
      <strong>File format</strong>
      <div className={s.segment}>
        {formats.map((format) => (
          <button
            key={format}
            aria-pressed={out.format === format}
            onClick={() => set({ ...out, format })}
          >
            {format === 'webp' ? 'WebP' : format.toUpperCase()}
          </button>
        ))}
      </div>
      {out.format !== 'png' ? (
        <>
          <Slider
            label='Quality'
            min={1}
            value={out.quality}
            unit='%'
            set={(quality) => set({ ...out, quality })}
          />
          <label>
            Maximum KB per image (optional)
            <input
              type='number'
              placeholder='No size limit'
              value={out.limit}
              min={1}
              max={102400}
              onChange={(event) => set({ ...out, limit: event.target.value })}
            />
          </label>
          {!validLimit(out) ? (
            <p className={s.error}>Use a whole number from 1 to 102400.</p>
          ) : (
            <p>Quality can decrease to meet the limit. Dimensions stay fixed.</p>
          )}
        </>
      ) : (
        <p>PNG preserves details without quality loss and supports transparency.</p>
      )}
      {out.format !== 'jpeg' && (
        <label className={s.check}>
          <input
            type='checkbox'
            checked={e.transparent}
            onChange={(event) => update({ transparent: event.target.checked })}
          />
          Keep transparency
        </label>
      )}
      {(out.format === 'jpeg' || !e.transparent) && (
        <Color
          label='Background'
          value={e.background}
          set={(background) => update({ background }, 'background')}
        />
      )}
      <p>
        Format, quality and size limit apply to all files. Exports are still images with original
        metadata removed.
      </p>
    </>
  );
}
