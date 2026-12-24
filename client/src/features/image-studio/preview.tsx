import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Icons } from '@/components/icons';
import {
  type Settings,
  type Point,
  type Output,
  dimensions,
  nativeSize,
  framing,
  clamp,
  selection,
  full,
  valid
} from './model';
import { type Source, draw, sampleColor } from './render';
import s from './studio.module.css';

const pan = (offset: number, space: number, value: number) =>
  Math.abs(space) < 0.01 ? value : Math.round(clamp(value + (offset / space) * 100, 0, 100));
function point(event: PointerEvent<HTMLCanvasElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: clamp((event.clientX - rect.left) / rect.width),
    y: clamp((event.clientY - rect.top) / rect.height)
  };
}

export type Mode = 'edit' | 'crop' | 'pick' | 'before';
type Props = {
  source: Source;
  edit: Settings;
  out: Output;
  mode: Mode;
  setMode: (m: Mode) => void;
  update: (patch: Partial<Settings>, group?: string) => void;
};
export function Preview({ source, edit, out, mode, setMode, update }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ start: Point; edit: Settings; pointer: number } | null>(null);
  const [area, setArea] = useState(edit.crop);
  const [error, report] = useState('');
  const original = mode !== 'edit';
  const size = dimensions(source, edit);
  const ok = original || valid(size);
  const box = framing(nativeSize(source, edit), size, edit);
  const movable =
    Math.abs(box.width - size.width) > 0.01 || Math.abs(box.height - size.height) > 0.01;
  const cropSize = nativeSize(source, { ...edit, crop: area, turn: 0 });
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const frame = requestAnimationFrame(() => {
      try {
        if (original) {
          canvas.width = source.preview.width;
          canvas.height = source.preview.height;
          canvas.getContext('2d')!.drawImage(source.preview, 0, 0);
        } else draw(canvas, source.preview, source, edit, out, true);
        report('');
      } catch {
        report('Could not render this image. Try resetting the edits.');
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [source, edit, out, original]);
  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (!event.isPrimary || event.button !== 0 || mode === 'before') return;
    const start = point(event);
    if (mode === 'pick') {
      update({ keyColor: sampleColor(event.currentTarget, start.x, start.y) });
      setMode('edit');
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { start, edit, pointer: event.pointerId };
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId) return;
    const end = point(event);
    if (mode === 'crop') {
      setArea(selection(d.start, end));
      return;
    }
    const base = d.edit;
    const box = framing(nativeSize(source, base), size, base);
    const x = pan((end.x - d.start.x) * size.width, size.width - box.width, base.x);
    const y = pan((end.y - d.start.y) * size.height, size.height - box.height, base.y);
    if (x !== edit.x || y !== edit.y) update({ x, y }, 'pan');
  }
  return (
    <>
      <div className={s.stage} data-mode={mode} data-pan={movable}>
        {ok ? (
          <div className={s.canvasBox}>
            <canvas
              ref={ref}
              aria-label={original ? 'Original image' : 'Edited image'}
              onPointerDown={down}
              onPointerMove={move}
              onLostPointerCapture={() => {
                drag.current = null;
              }}
            />
            {mode === 'crop' && (
              <div
                className={s.crop}
                style={{
                  left: area.x * 100 + '%',
                  top: area.y * 100 + '%',
                  width: area.width * 100 + '%',
                  height: area.height * 100 + '%'
                }}
              />
            )}
          </div>
        ) : (
          <p>Enter valid dimensions for a preview.</p>
        )}
        {original && <span className={s.tag}>Original</span>}
        {error && (
          <span className={s.tag} role='alert'>
            {error}
          </span>
        )}
      </div>
      {mode === 'crop' ? (
        <div className={s.cropBar}>
          <div className={s.row}>
            <strong>Drag to select a crop</strong>
            <span>
              {cropSize.width} × {cropSize.height} px
            </span>
          </div>
          <div className={s.coords}>
            {(['x', 'y', 'width', 'height'] as const).map((key, i) => {
              const dim = key === 'x' || key === 'width' ? source.width : source.height;
              return (
                <label key={key}>
                  {['Left', 'Top', 'Width', 'Height'][i]}
                  <input
                    type='number'
                    min={0}
                    max={dim}
                    value={Math.round(area[key] * dim)}
                    onChange={(event) => {
                      const v = clamp(+event.target.value / dim);
                      const next = { ...area, [key]: v };
                      next.width = Math.min(next.width, 1 - next.x);
                      next.height = Math.min(next.height, 1 - next.y);
                      setArea(next);
                    }}
                  />
                </label>
              );
            })}
          </div>
          <div className={s.row}>
            <button onClick={() => setArea(full)}>Full frame</button>
            <div className={s.group}>
              <button onClick={() => setMode('edit')}>Cancel</button>
              <button
                className={s.primary}
                disabled={area.width * source.width < 0.99 || area.height * source.height < 0.99}
                onClick={() => {
                  update({
                    crop: area,
                    size: null,
                    percent: 100,
                    ratio: null,
                    zoom: 100,
                    x: 50,
                    y: 50
                  });
                  setMode('edit');
                }}
              >
                Apply crop
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className={s.caption}>
          {mode === 'pick' ? (
            <>
              <span>Choose a color on the image</span>
              <button onClick={() => setMode('edit')}>Cancel</button>
            </>
          ) : mode === 'before' ? (
            <>
              <span>
                Original · {source.width} × {source.height}
              </span>
              <button onClick={() => setMode('edit')}>Back to edits</button>
            </>
          ) : (
            <>
              <span>
                <Icons.aspect size={16} />
                {ok ? size.width + ' × ' + size.height + ' px' : 'Invalid dimensions'}
              </span>
              <span>
                {movable
                  ? 'Drag to reposition'
                  : edit.mode === 'fill'
                    ? 'Zoom to reposition'
                    : edit.mode === 'fit'
                      ? 'Fit to frame'
                      : 'Stretched to frame'}
              </span>
            </>
          )}
        </div>
      )}
    </>
  );
}
