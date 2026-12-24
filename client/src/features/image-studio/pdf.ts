import { PDFDocument } from 'pdf-lib';
import { exportFile, type Source } from './render';
import { type Settings } from './model';

export async function imagePdf(
  pages: { source: Source; edit: Settings }[],
  signal: AbortSignal,
  progress: (n: number) => void
) {
  const pdf = await PDFDocument.create();
  let total = 0;
  for (const [i, { source, edit }] of pages.entries()) {
    signal.throwIfAborted();
    progress(i + 1);
    const bytes = await exportFile(
      source,
      edit,
      { format: 'jpeg', quality: 92, limit: '' },
      signal
    );
    total += bytes.size;
    if (total > 80 * 1024 ** 2)
      throw Error('These pages exceed 80 MB. Resize the images before creating a PDF.');
    const photo = await pdf.embedJpg(await bytes.arrayBuffer());
    const [width, height] = photo.width > photo.height ? [842, 595] : [595, 842];
    const page = pdf.addPage([width, height]);
    const scale = Math.min(width / photo.width, height / photo.height);
    const size = photo.scale(scale);
    page.drawImage(photo, { ...size, x: (width - size.width) / 2, y: (height - size.height) / 2 });
  }
  signal.throwIfAborted();
  return pdf.save();
}
