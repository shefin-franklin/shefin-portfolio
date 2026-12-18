function canvas(size: number) {
  const element = document.createElement('canvas');
  element.width = element.height = size;
  const context = element.getContext('2d');
  if (!context) throw Error('Canvas unavailable.');
  return context;
}

// Rasterise user artwork locally. Only our own PNG is embedded in the exported SVG.
export async function readLogo(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw Error('Choose a PNG, JPEG or WebP image up to 5 MB.');
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw Error('This image could not be read.');
  try {
    const ctx = canvas(384);
    const ratio = 384 / Math.max(bitmap.width, bitmap.height);
    const w = bitmap.width * ratio,
      h = bitmap.height * ratio;
    ctx.drawImage(bitmap, (384 - w) / 2, (384 - h) / 2, w, h);
    return ctx.canvas.toDataURL('image/png');
  } finally {
    bitmap.close();
  }
}

export async function raster(src: string, size: number) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const ctx = canvas(size);
  ctx.drawImage(image, 0, 0, size, size);
  return ctx;
}

export async function png(src: string, size: number) {
  const ctx = await raster(src, size);
  return new Promise<Blob>((resolve, reject) =>
    ctx.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('Export failed.'))))
  );
}

export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
