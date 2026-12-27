import { openPdf } from './pdf-reader';
import { pages } from './pages';
import { download, surface, toBlob, zip } from './files';

export async function extract(
  file: File,
  range: string,
  format: 'text' | 'png' | 'jpeg' | 2 | 4 | 6,
  signal: AbortSignal,
  progress: (value: string) => void
) {
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = openPdf(bytes);
  const stop = () => void task.destroy().catch(() => {});
  signal.addEventListener('abort', stop, { once: true });
  try {
    const pdf = await task.promise.catch(() => {
      throw Error('Choose a valid, unlocked PDF.');
    });
    if (!pdf.numPages || pdf.numPages > 300) throw Error('Use a PDF with 1–300 pages.');
    const indices = pages(range, pdf.numPages);
    if (format !== 'text' && indices.length > 75)
      throw Error('Select up to 75 pages per image or handout export.');
    const sheets =
      typeof format === 'number'
        ? await (await import('./contact-sheet')).contactSheet(format)
        : null;
    const images: Record<string, Uint8Array> = {};
    const text: string[] = [];
    let total = 0,
      hasText = false;
    for (const [index, i] of indices.entries()) {
      signal.throwIfAborted();
      progress('Exporting page ' + (index + 1) + ' of ' + indices.length + '…');
      const page = await pdf.getPage(i + 1);
      try {
        if (format === 'text') {
          const content = await page.getTextContent();
          const lines = content.items
            .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
            .join('')
            .trim();
          if (lines) hasText = true;
          total += lines.length;
          if (total > 5000000)
            throw Error('Text exceeds five million characters. Export fewer pages.');
          text.push('Page ' + (i + 1) + '\n' + (lines || '[No selectable text]'));
        } else {
          const size = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(3, (sheets ? 1600 : 3000) / Math.max(size.width, size.height))
          });
          const canvas = surface(Math.ceil(viewport.width), Math.ceil(viewport.height));
          try {
            await page.render({ canvas, viewport }).promise;
            signal.throwIfAborted();
            const blob = await toBlob(canvas, sheets ? 'image/jpeg' : 'image/' + format, 0.92);
            total += blob.size;
            if (total > 80 * 1024 ** 2)
              throw Error('Images exceed 80 MB. Select fewer pages or choose JPEG.');
            if (sheets) {
              await sheets.add(await blob.arrayBuffer(), 'Page ' + (i + 1));
              continue;
            }
            const name =
              'page-' + String(i + 1).padStart(3, '0') + (format === 'png' ? '.png' : '.jpg');
            images[name] = new Uint8Array(await blob.arrayBuffer());
          } finally {
            canvas.width = 0;
          }
        }
      } finally {
        page.cleanup();
      }
    }
    signal.throwIfAborted();
    if (sheets) {
      const data = await sheets.save();
      signal.throwIfAborted();
      download('handout.pdf', data);
    } else if (format === 'text') {
      if (!hasText) throw Error('No selectable text found. Scanned pages need OCR.');
      download('pages.txt', new Blob([text.join('\n\n')], { type: 'text/plain;charset=utf-8' }));
    } else if (indices.length === 1) {
      const [name, data] = Object.entries(images)[0];
      download(name, new Blob([new Uint8Array(data)], { type: 'image/' + format }));
    } else await zip('pages.zip', images, signal);
    return 'Exported ' + indices.length + (indices.length === 1 ? ' page.' : ' pages.');
  } finally {
    signal.removeEventListener('abort', stop);
    if (!signal.aborted) await task.destroy();
  }
}
