import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { contactSheet } from '../studio/contact-sheet';
import { exportFile, type Source } from './render';
import { type Settings } from './model';

const number = (n: number) => String(n).padStart(2, '0');

export async function imagePdf(
  pages: { source: Source; edit: Settings }[],
  signal: AbortSignal,
  progress: (n: number) => void,
  gallery: boolean,
  layout: string
) {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Image collection');
  const font = gallery ? await pdf.embedFont(StandardFonts.HelveticaBold) : null;
  const sheets =
    layout === '2' || layout === '4' || layout === '6'
      ? await contactSheet(layout === '2' ? 2 : layout === '4' ? 4 : 6)
      : null;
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
    if (sheets) {
      await sheets.add(await bytes.arrayBuffer(), 'Image ' + (i + 1));
      continue;
    }
    const photo = await pdf.embedJpg(await bytes.arrayBuffer());
    const [short, long] = layout === 'Letter' ? [612, 792] : [595, 842];
    const [width, height] = photo.width > photo.height ? [long, short] : [short, long];
    const page = pdf.addPage([width, height]);
    const scale = Math.min(
      (width - (gallery ? 64 : 0)) / photo.width,
      (height - (gallery ? 84 : 0)) / photo.height
    );
    const size = photo.scale(scale);
    page.drawImage(photo, {
      ...size,
      x: (width - size.width) / 2,
      y: (height - size.height) / 2 + (gallery ? 10 : 0)
    });
    if (font) {
      const label = number(i + 1) + '   /   ' + number(pages.length);
      const center = width / 2;
      page.drawText(label, {
        x: center - font.widthOfTextAtSize(label, 9) / 2,
        y: 22,
        font,
        size: 9,
        color: rgb(0.06, 0.3, 0.27)
      });
      for (const side of [-1, 1]) {
        page.drawLine({
          start: { x: center + side * 34, y: 25 },
          end: { x: center + side * 78, y: 25 },
          thickness: 0.7,
          color: rgb(0.67, 0.77, 0.74)
        });
      }
    }
  }
  signal.throwIfAborted();
  return sheets ? sheets.save() : pdf.save();
}
