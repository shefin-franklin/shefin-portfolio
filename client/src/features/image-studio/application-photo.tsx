'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { printDensity } from './density';
import { compress } from './model';
import { Field, useTask } from '../studio/ui';
import { download, toBlob } from '../studio/files';
import s from '../studio/studio.module.css';

const presets = [
  ['Passport · 35 × 45 mm at 300 ppi', 413, 531],
  ['Square · 2 × 2 in at 300 ppi', 600, 600],
  ['Application photo · 200 × 230 px', 200, 230],
  ['Signature · 140 × 60 px', 140, 60, 'fit'],
  ['Application thumbnail · 100 × 120 px', 100, 120],
  ['Wide signature · 300 × 80 px', 300, 80, 'fit'],
  ['Custom dimensions', 0, 0]
] as const;

export default function ApplicationPhoto() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [turns, rotate] = useState(0);
  const [bitmap, setBitmap] = useState<ImageBitmap>();
  const [preset, setPreset] = useState('0');
  const [width, setWidth] = useState('413'),
    [height, setHeight] = useState('531');
  const [mode, setMode] = useState('crop');
  const [x, setX] = useState('50'),
    [y, setY] = useState('50'),
    [zoom, setZoom] = useState('100');
  const [format, setFormat] = useState('jpeg'),
    [limit, setLimit] = useState('');
  const { busy, run, status } = useTask();
  const w = Number(width),
    h = Number(height);
  const valid = [w, h].every((v) => Number.isInteger(v) && v > 0 && v <= 4096) && w * h <= 12000000;
  function centre() {
    setX('50');
    setY('50');
    setZoom('100');
  }
  useEffect(() => () => bitmap?.close(), [bitmap]);
  useEffect(() => {
    if (!bitmap || !valid || !ref.current) return;
    const ctx = ref.current.getContext('2d')!;
    const width = turns % 2 ? bitmap.height : bitmap.width;
    const height = turns % 2 ? bitmap.width : bitmap.height;
    const scale =
      mode === 'crop'
        ? (Math.max(w / width, h / height) * Number(zoom)) / 100
        : Math.min(w / width, h / height);
    const dw = width * scale,
      dh = height * scale;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.translate(((w - dw) * Number(x)) / 100 + dw / 2, ((h - dh) * Number(y)) / 100 + dh / 2);
    ctx.rotate((turns * Math.PI) / 2);
    ctx.scale(scale, scale);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    ctx.restore();
  }, [valid, bitmap, w, h, x, y, zoom, mode, turns]);
  async function open(file: File) {
    if (
      file.size > 20 * 1024 ** 2 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    )
      throw Error('Choose a JPEG, PNG or WebP up to 20 MB.');
    const image = await createImageBitmap(file).catch(() => {
      throw Error('Unable to read this image.');
    });
    if (image.width * image.height > 48000000) {
      image.close();
      throw Error('Use an image under 48 megapixels.');
    }
    centre();
    rotate(0);
    setBitmap(image);
  }
  async function save() {
    const canvas = ref.current!;
    if (!bitmap || !valid || !canvas) throw Error('Choose a photo and valid dimensions first.');
    const blob = await compress(
      { format: format === 'jpeg' ? 'jpeg' : 'png', quality: 96, limit },
      async (q) => {
        const file = await toBlob(canvas, 'image/' + format, q);
        return preset === '0' || preset === '1' ? printDensity(file) : file;
      }
    );
    download('application-' + w + 'x' + h + (format === 'jpeg' ? '.jpg' : '.png'), blob);
    return 'Downloaded ' + w + ' × ' + h + ' px · ' + (blob.size / 1024).toFixed(1) + ' KB';
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(save);
      }}
    >
      <fieldset className={s.grid} disabled={busy}>
        <div className={s.panel}>
          <h2>Image settings</h2>
          <label>
            Source image
            <input
              type='file'
              accept='image/jpeg,image/png,image/webp'
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void run(() => open(file));
              }}
            />
          </label>
          {bitmap && (
            <small>
              Current source · {bitmap.width} × {bitmap.height} px
            </small>
          )}
          <label>
            Format preset
            <select
              value={preset}
              onChange={(e) => {
                const i = e.target.value;
                setPreset(i);
                const [, pw, ph, framing] = presets[+i];
                if (pw) {
                  setWidth(String(pw));
                  setHeight(String(ph));
                  setMode(framing ?? 'crop');
                  centre();
                }
              }}
            >
              {presets.map(([name], i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className={s.fields}>
            <Field
              label='Width (px)'
              type='number'
              min='1'
              max='4096'
              required
              value={width}
              onValue={(v) => {
                setPreset(String(presets.length - 1));
                setWidth(v);
              }}
            />
            <Field
              label='Height (px)'
              type='number'
              min='1'
              max='4096'
              required
              value={height}
              onValue={(v) => {
                setPreset(String(presets.length - 1));
                setHeight(v);
              }}
            />
          </div>
          <label>
            Framing
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                centre();
              }}
            >
              <option value='crop'>Crop to fill</option>
              <option value='fit'>Fit with white margins</option>
            </select>
          </label>
          {bitmap && (
            <div className={s.actions}>
              <button
                type='button'
                onClick={() => {
                  rotate((turns + 1) % 4);
                  centre();
                }}
              >
                Rotate 90°
              </button>
              <button
                type='button'
                onClick={() => {
                  rotate(0);
                  centre();
                }}
              >
                Reset framing
              </button>
            </div>
          )}
          {mode === 'crop' && (
            <>
              <Field
                type='range'
                label={'Zoom · ' + zoom + '%'}
                min='100'
                max='300'
                value={zoom}
                onValue={setZoom}
              />
              <div className={s.fields}>
                <Field type='range' label='Horizontal position' value={x} onValue={setX} />
                <Field type='range' label='Vertical position' value={y} onValue={setY} />
              </div>
            </>
          )}
          <small>
            The two print presets include 300 ppi metadata. Check the application’s current size,
            background and framing rules.
          </small>
        </div>
        <div className={s.panel}>
          <h2>Preview</h2>
          <div className={s.preview}>
            {!bitmap ? (
              <p>Choose an image to preview it here.</p>
            ) : valid ? (
              <canvas className={s.photo} ref={ref} width={w} height={h} />
            ) : (
              <p>Use 1–4096 px per side and up to 12 megapixels.</p>
            )}
          </div>
          <div className={s.fields}>
            <label>
              File type
              <select value={format} onChange={(e) => setFormat(e.target.value)}>
                <option value='jpeg'>JPEG</option>
                <option value='png'>PNG</option>
              </select>
            </label>
            {format === 'jpeg' && (
              <Field
                label='Maximum KB (optional)'
                type='number'
                min='1'
                max='102400'
                value={limit}
                onValue={setLimit}
              />
            )}
          </div>
          <button className={s.primary} disabled={!bitmap || !valid}>
            Download image
          </button>
          {status}
          <small>Your image stays on this device.</small>
          <small>
            For batch editing, filters and watermarks, open{' '}
            <Link href='/tools/image'>Image Studio</Link>.
          </small>
        </div>
      </fieldset>
    </form>
  );
}
