import { photoLimit, bannerLimit } from '#shared/profile-art';
export const accept = 'image/jpeg,image/png,image/webp';
// Crop in the browser so the server only receives a compact image.
// Re-encoding also removes EXIF location data and any animation.
export async function crop(file: File, part: 'photo' | 'banner') {
  if (file.size > 2 * 1024 * 1024 || !accept.split(',').includes(file.type)) throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = part === 'banner' ? 3 : 1;
    const width = Math.min(bitmap.width, bitmap.height * ratio);
    const height = width / ratio;
    const canvas = document.createElement('canvas');
    const limit = part === 'banner' ? bannerLimit : photoLimit;
    for (const size of part === 'banner' ? [960, 768, 540, 360, 240] : [240, 192, 128]) {
      canvas.width = Math.max(1, Math.min(size, width));
      canvas.height = Math.max(1, Math.round(canvas.width / ratio));
      const context = canvas.getContext('2d');
      if (!context) throw Error();
      context.imageSmoothingQuality = 'high';
      context.drawImage(
        bitmap,
        (bitmap.width - width) / 2,
        (bitmap.height - height) / 2,
        width,
        height,
        0,
        0,
        canvas.width,
        canvas.height
      );
      const encoded = canvas.toDataURL('image/webp', 0.86);
      if (encoded.length <= limit && /^data:image\/(webp|png);base64,/.test(encoded))
        return encoded;
    }
    throw Error();
  } finally {
    bitmap.close();
  }
}
