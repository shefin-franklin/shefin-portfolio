import { PDFDocument } from 'pdf-lib';
import { openPdf } from './pdf-reader';
import { surface, toBlob } from './files';

export async function compress(
  bytes: ArrayBuffer,
  quality: number,
  signal: AbortSignal,
  progress: (page: number, count: number) => void
) {
  signal.throwIfAborted();
  // PDF.js transfers the input buffer to its worker, detaching it on this thread.
  const originalSize = bytes.byteLength;
  const task = openPdf(bytes);
  const stop = () => void task.destroy().catch(() => {});
  signal.addEventListener('abort', stop, { once: true });
  try {
    const src = await task.promise.catch(() => {
      throw Error('Unable to open this file. Choose a valid, unlocked PDF.');
    });
    if (src.numPages > 75) throw Error('Compress up to 75 pages at a time.');
    const out = await PDFDocument.create();
    let imageBytes = 0;
    for (let i = 1; i <= src.numPages; i++) {
      signal.throwIfAborted();
      progress(i, src.numPages);
      const page = await src.getPage(i);
      const { width, height } = page.getViewport({ scale: 1 });
      const scale = Math.min(quality > 0.65 ? 1.8 : 1.25, 2000 / Math.max(width, height));
      const viewport = page.getViewport({ scale });
      const canvas = surface(Math.ceil(viewport.width), Math.ceil(viewport.height));
      try {
        await page.render({ canvas, viewport }).promise;
        const blob = await toBlob(canvas, 'image/jpeg', quality);
        signal.throwIfAborted();
        // pdf-lib embeds JPEG streams verbatim. The remaining pages can only add bytes.
        imageBytes += blob.size;
        if (imageBytes >= originalSize) return null;
        const image = await out.embedJpg(await blob.arrayBuffer());
        out.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
      } finally {
        canvas.width = 0;
        page.cleanup();
      }
    }
    return await out.save();
  } finally {
    signal.removeEventListener('abort', stop);
    if (!signal.aborted) await task.destroy();
  }
}
