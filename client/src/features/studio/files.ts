export function download(name: string, data: Blob | Uint8Array) {
  const url = URL.createObjectURL(
    data instanceof Blob
      ? data
      : new Blob([new Uint8Array(data)], {
          type: name.endsWith('.pdf') ? 'application/pdf' : 'application/zip'
        })
  );
  const a = document.createElement('a');
  a.download = name;
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export function toBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(Error('Could not encode this image. Try a smaller size.')),
      type,
      quality
    )
  );
}
export function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
export async function zip(name: string, files: Record<string, Uint8Array>, signal?: AbortSignal) {
  const { zipSync } = await import('fflate');
  signal?.throwIfAborted();
  download(name, zipSync(files, { level: 0 }));
}
