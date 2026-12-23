import { PDFDocument } from 'pdf-lib';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import { surface, toBlob } from './files';

GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export async function compress(bytes: ArrayBuffer, quality: number) {
  const task = getDocument({ data: bytes, isEvalSupported: false, useWasm: false });
  try {
    const src = await task.promise;
    if (src.numPages > 75) throw Error('Compress up to 75 pages at a time.');
    const out = await PDFDocument.create();
    for (let i = 1; i <= src.numPages; i++) {
      const page = await src.getPage(i);
      const { width, height } = page.getViewport({ scale: 1 });
      const scale = Math.min(quality > 0.65 ? 1.8 : 1.25, 2000 / Math.max(width, height));
      const viewport = page.getViewport({ scale });
      const canvas = surface(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({ canvas, viewport }).promise;
      const image = await out.embedJpg(
        await (await toBlob(canvas, 'image/jpeg', quality)).arrayBuffer()
      );
      out.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
      canvas.width = 0;
      page.cleanup();
    }
    return out.save();
  } finally {
    await task.destroy();
  }
}
