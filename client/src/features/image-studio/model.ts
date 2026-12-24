export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
export type Rect = Point & Size;
export const full: Rect = { x: 0, y: 0, width: 1, height: 1 };
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(n, min));
export const formats = ['jpeg', 'png', 'webp'] as const;
export type Format = (typeof formats)[number];
export const presets = [
  ['Square post', 1080, 1080],
  ['Portrait post', 1080, 1350],
  ['Story / Reel', 1080, 1920],
  ['YouTube thumbnail', 1280, 720],
  ['Full HD', 1920, 1080],
  ['Link preview', 1200, 630],
  ['Profile picture', 512, 512],
  ['Website icon', 64, 64]
] as const;
export const tones = {
  Original: { brightness: 100, contrast: 100, saturation: 100, warmth: 0 },
  Vivid: { brightness: 104, contrast: 113, saturation: 135, warmth: 3 },
  Mono: { brightness: 102, contrast: 115, saturation: 0, warmth: 0 },
  Faded: { brightness: 105, contrast: 82, saturation: 75, warmth: 16 },
  Cool: { brightness: 100, contrast: 108, saturation: 95, warmth: -22 },
  Sunset: { brightness: 103, contrast: 105, saturation: 120, warmth: 32 }
};
export const initial = {
  crop: full,
  turn: 0,
  flipX: false,
  flipY: false,
  size: null as Size | null,
  percent: 100,
  ratio: null as number | null,
  mode: 'fill' as 'fit' | 'fill' | 'stretch',
  x: 50,
  y: 50,
  zoom: 100,
  ...tones.Original,
  cutout: false,
  keyColor: '#ffffff',
  tolerance: 24,
  softness: 8,
  text: '',
  ink: '#ffffff',
  fontSize: 6,
  opacity: 80,
  position: 8,
  shadow: true,
  background: '#ffffff',
  transparent: true
};
export type Settings = typeof initial;
export type Output = { format: Format; quality: number; limit: string };
export const defaultOutput: Output = { format: 'jpeg', quality: 90, limit: '' };
export function selection(a: Point, b: Point): Rect {
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y);
  return { x, y, width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}
export function scaled(source: Size, side: number, area = Infinity): Size {
  const ratio = Math.min(
    1,
    side / Math.max(source.width, source.height),
    Math.sqrt(area / (source.width * source.height))
  );
  const width = Math.max(1, Math.round(source.width * ratio));
  const height = Math.max(1, Math.round(source.height * ratio));
  // Rounding both sides up can exceed the pixel cap. Trim the longer side
  // by the smallest possible amount, including very narrow panoramas.
  if (width * height <= area) return { width, height };
  return width >= height
    ? { width: Math.floor(area / height), height }
    : { width, height: Math.floor(area / width) };
}
export function nativeSize(source: Size, edit: Settings): Size {
  const w = Math.max(1, Math.round(source.width * edit.crop.width)),
    h = Math.max(1, Math.round(source.height * edit.crop.height));
  return edit.turn % 2 ? { width: h, height: w } : { width: w, height: h };
}
// Keep percentage edits relative until render so a batch can mix aspect ratios.
export function dimensions(source: Size, edit: Settings) {
  if (edit.size) return edit.size;
  const { width, height } = nativeSize(source, edit);
  return scaled(
    {
      width: Math.max(1, Math.round((width * edit.percent) / 100)),
      height: Math.max(1, Math.round((height * edit.percent) / 100))
    },
    8192,
    16000000
  );
}
export function valid({ width: w, height: h }: Size) {
  return [w, h].every((v) => Number.isInteger(v) && v > 0 && v <= 8192) && w * h <= 16000000;
}
export function rotate(edit: Settings, by: number): Settings {
  const { size } = edit;
  return {
    ...edit,
    ratio: edit.ratio ? 1 / edit.ratio : null,
    turn: (edit.turn + by + 4) % 4,
    flipX: edit.flipY,
    flipY: edit.flipX,
    size: size ? { width: size.height, height: size.width } : null,
    x: by > 0 ? 100 - edit.y : edit.y,
    y: by > 0 ? edit.x : 100 - edit.x
  };
}
export function framing(source: Size, target: Size, e: Settings): Rect {
  const scale =
    e.mode === 'fit'
      ? Math.min(target.width / source.width, target.height / source.height)
      : (Math.max(target.width / source.width, target.height / source.height) * e.zoom) / 100;
  const w = e.mode === 'stretch' ? target.width : source.width * scale,
    h = e.mode === 'stretch' ? target.height : source.height * scale;
  return {
    width: w,
    height: h,
    x: ((target.width - w) * e.x) / 100,
    y: ((target.height - h) * e.y) / 100
  };
}
export type History = { past: Settings[]; edit: Settings; future: Settings[] };
export const fresh = (): History => ({ past: [], edit: initial, future: [] });
export function change(h: History, next: Settings, group = false): History {
  return { past: group ? h.past : [...h.past.slice(-39), h.edit], edit: next, future: [] };
}
export function step(h: History, forward: boolean): History {
  const { past, edit, future } = h;
  if (forward)
    return future.length ? { past: [...past, edit], edit: future[0], future: future.slice(1) } : h;
  return past.length
    ? { past: past.slice(0, -1), edit: past[past.length - 1], future: [edit, ...future] }
    : h;
}
export function bytes(n: number) {
  return n < 1024
    ? n + ' B'
    : n < 1024 ** 2
      ? (n / 1024).toFixed(1) + ' KB'
      : (n / 1024 ** 2).toFixed(1) + ' MB';
}
export function outputName(name: string, format: Format, used = new Set<string>()) {
  const base =
    name
      .replace(/\.[^.]*$/, '')
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .slice(0, 96)
      .replace(/[\uD800-\uDBFF]$/, '') || 'image';
  const ext = format === 'jpeg' ? '.jpg' : '.' + format;
  let result = base + '-edited' + ext;
  for (let i = 2; used.has(result.toLowerCase()); i++) result = base + '-edited-' + i + ext;
  used.add(result.toLowerCase());
  return result;
}
export function validLimit(out: Output) {
  return (
    out.format === 'png' ||
    out.limit === '' ||
    (Number.isInteger(+out.limit) && +out.limit >= 1 && +out.limit <= 102400)
  );
}
export async function compress(out: Output, encode: (q: number) => Promise<Blob>) {
  if (!validLimit(out)) throw Error('Enter a maximum size between 1 and 102400 KB.');
  if (!Number.isFinite(out.quality) || out.quality < 1 || out.quality > 100)
    throw Error('Use quality between 1 and 100%.');
  let high = out.quality / 100;
  let best = await encode(high);
  const limit = Number(out.limit) * 1024;
  if (!limit || out.format === 'png' || best.size <= limit) return best;
  let low = 0.01;
  best = await encode(low);
  if (best.size > limit)
    throw Error('The size limit is too small. Reduce the dimensions or raise the limit.');
  for (let n = 0; n < 7; n++) {
    const q = (high + low) / 2,
      blob = await encode(q);
    if (blob.size <= limit) {
      best = blob;
      low = q;
    } else high = q;
  }
  return best;
}
