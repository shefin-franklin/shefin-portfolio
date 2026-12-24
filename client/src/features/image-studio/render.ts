import { surface, toBlob } from '../studio/files.ts';
import {
  type Size,
  type Settings,
  type Output,
  compress,
  dimensions,
  framing,
  scaled,
  valid,
  clamp,
  nativeSize
} from './model.ts';

export const accept = 'image/jpeg,image/png,image/webp,image/avif,image/gif';
export type Source = Size & { file: File; preview: ImageBitmap; thumb: string };
export async function decode(file: File) {
  if (!accept.split(',').includes(file.type) || !file.size || file.size > 20 * 1024 ** 2)
    throw Error('Choose a JPEG, PNG, WebP, AVIF or GIF up to 20 MB.');
  const image = await createImageBitmap(file).catch(() => {
    throw Error('This file is damaged or unsupported in your browser.');
  });
  if (image.width * image.height > 48000000 || Math.max(image.width, image.height) > 32768) {
    image.close();
    throw Error('Use an image up to 48 megapixels and 32768 px per side.');
  }
  return image;
}
export async function prepare(file: File): Promise<Source> {
  const image = await decode(file);
  const { width, height } = image;
  try {
    const thumb = scaled(image, 100),
      small = surface(thumb.width, thumb.height);
    small.getContext('2d')!.drawImage(image, 0, 0, thumb.width, thumb.height);
    const url = small.toDataURL('image/png');
    const size = scaled(image, 1400, 1300000);
    const preview = await createImageBitmap(image, {
      resizeWidth: size.width,
      resizeHeight: size.height,
      resizeQuality: 'high'
    });
    return { file, width, height, preview, thumb: url };
  } finally {
    image.close();
  }
}
export function adjust(data: Uint8ClampedArray, s: Settings) {
  const key = parseInt(s.keyColor.slice(1), 16),
    red = key >> 16,
    green = (key >> 8) & 255,
    blue = key & 255;
  const saturation = s.saturation / 100,
    contrast = s.contrast / 100;
  const scale = (s.brightness / 100) * contrast,
    offset = 128 * (1 - contrast);
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    if (s.cutout) {
      const distance = Math.max(Math.abs(r - red), Math.abs(g - green), Math.abs(b - blue));
      if (distance <= s.tolerance) data[i + 3] = 0;
      else if (distance < s.tolerance + s.softness)
        data[i + 3] *= (distance - s.tolerance) / s.softness;
    }
    const base = (0.2126 * r + 0.7152 * g + 0.0722 * b) * (1 - saturation);
    data[i] = (base + saturation * r) * scale + offset + s.warmth;
    data[i + 1] = (base + saturation * g) * scale + offset;
    data[i + 2] = (base + saturation * b) * scale + offset - s.warmth;
  }
}
export function draw(
  canvas: HTMLCanvasElement,
  image: ImageBitmap,
  source: Size,
  s: Settings,
  out: Output,
  preview = false
) {
  const size = dimensions(source, s);
  if (!valid(size)) throw Error('Use 1–8192 px per side and up to 16 megapixels.');
  const { width: w, height: h } = preview ? scaled(size, 1400, 1300000) : size;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable. Try a smaller size.');
  const box = framing(nativeSize(source, s), canvas, s);
  const { crop, turn } = s;
  const dw = turn % 2 ? box.height : box.width,
    dh = turn % 2 ? box.width : box.height;
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.translate(box.x + box.width / 2, box.y + box.height / 2);
  ctx.scale(s.flipX ? -1 : 1, s.flipY ? -1 : 1);
  ctx.rotate((turn * Math.PI) / 2);
  ctx.drawImage(
    image,
    crop.x * image.width,
    crop.y * image.height,
    crop.width * image.width,
    crop.height * image.height,
    -dw / 2,
    -dh / 2,
    dw,
    dh
  );
  ctx.restore();
  if (s.cutout || s.brightness !== 100 || s.contrast !== 100 || s.saturation !== 100 || s.warmth) {
    const pixels = ctx.getImageData(0, 0, w, h);
    adjust(pixels.data, s);
    ctx.putImageData(pixels, 0, 0);
  }
  if (!s.transparent || out.format === 'jpeg') {
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = s.background;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (s.text.trim()) {
    const unit = Math.min(w, h),
      pad = unit * 0.04;
    const size = (unit * s.fontSize) / 100;
    const col = s.position % 3,
      row = Math.floor(s.position / 3);
    ctx.fillStyle = s.ink;
    ctx.globalAlpha = s.opacity / 100;
    ctx.textAlign = col === 0 ? 'left' : col === 1 ? 'center' : 'right';
    ctx.textBaseline = 'middle';
    if (s.shadow) {
      ctx.shadowBlur = size * 0.12;
      ctx.shadowColor = '#000a';
      ctx.shadowOffsetY = size * 0.04;
    }
    ctx.font = '600 ' + size + 'px Arial, sans-serif';
    ctx.fillText(
      s.text.trim(),
      [pad, w / 2, w - pad][col],
      [pad + size / 2, h / 2, h - pad - size / 2][row],
      w - pad * 2
    );
  }
}
export function sampleColor(canvas: HTMLCanvasElement, x: number, y: number) {
  const { width, height } = canvas;
  const p = canvas
    .getContext('2d')!
    .getImageData(
      clamp(Math.floor(x * width), 0, width - 1),
      clamp(Math.floor(y * height), 0, height - 1),
      1,
      1
    ).data;
  return '#' + Array.from(p.slice(0, 3), (n) => n.toString(16).padStart(2, '0')).join('');
}
export async function exportFile(source: Source, s: Settings, out: Output, signal: AbortSignal) {
  const canvas = surface(1, 1);
  const image = await decode(source.file);
  try {
    signal.throwIfAborted();
    draw(canvas, image, source, s, out);
  } finally {
    image.close();
  }
  try {
    return await compress(out, async (q) => {
      signal.throwIfAborted();
      const type = 'image/' + out.format;
      const blob = await toBlob(canvas, type, q);
      signal.throwIfAborted();
      if (blob.type !== type)
        throw Error('Your browser does not support that format. Choose JPEG or PNG.');
      return blob;
    });
  } finally {
    canvas.width = 0;
  }
}
