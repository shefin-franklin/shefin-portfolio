import sharp from 'sharp';
import { hostedArtwork } from '#shared/profile-art';

// Only cache immutable image inputs after the route confirms the page is still
// public. Never reuse page content, moderation decisions or failed downloads.
type Entry = { expires: number; image: Promise<string | undefined> };
const recent = new Map<string, Entry>();

export function artwork(value: string | undefined, width: number, height: number) {
  if (!value) return;
  if (!hostedArtwork.test(value))
    return value.startsWith('data:image/') ? render(value, width, height) : undefined;
  const key = width + 'x' + height + ':' + value;
  const hit = recent.get(key);
  if (hit && hit.expires > Date.now()) return hit.image;
  // Bound per-worker memory even when many different pages are shared.
  if (recent.size >= 12) recent.delete(recent.keys().next().value!);
  const image = render(value, width, height);
  recent.set(key, { expires: Date.now() + 300000, image });
  void image.then((result) => {
    if (!result && recent.get(key)?.image === image) recent.delete(key);
  });
  return image;
}

// Convert legacy data URLs or signed Cloudinary artwork to PNG for
// next/og and fall back to a preset if a thumbnail is malformed.
async function render(value: string, width: number, height: number) {
  try {
    let data: Buffer;
    if (hostedArtwork.test(value)) {
      const response = await fetch(value, {
        redirect: 'error',
        signal: AbortSignal.timeout(3500),
        cache: 'no-store'
      });
      if (!response.ok || response.headers.get('content-type') !== 'image/webp') return;
      data = Buffer.from(await response.arrayBuffer());
    } else {
      data = Buffer.from(value.split(',')[1], 'base64');
    }
    const png = await sharp(data, { limitInputPixels: 1024 * 512 })
      .resize(width, height, { fit: 'cover' })
      .png()
      .toBuffer();
    return 'url(data:image/png;base64,' + png.toString('base64') + ')';
  } catch {
    return;
  }
}
