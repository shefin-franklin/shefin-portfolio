import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

// A4 contact sheets use the same reading order for photos and PDF handouts.
export async function contactSheet(perPage: 2 | 4 | 6) {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Contact sheet');
  const font = pdf.embedStandardFont(StandardFonts.Helvetica);
  const [width, height] = perPage === 2 ? [842, 595] : [595, 842];
  const rows = perPage / 2;
  const cellWidth = (width - 40) / 2,
    cellHeight = (height - 40) / rows;
  let index = 0;
  return {
    async add(bytes: ArrayBuffer, label: string) {
      const image = await pdf.embedJpg(bytes);
      const slot = index % perPage;
      const page = slot ? pdf.getPage(Math.floor(index / perPage)) : pdf.addPage([width, height]);
      const left = 20 + (slot % 2) * cellWidth;
      const top = height - 20 - Math.floor(slot / 2) * cellHeight;
      const scale = Math.min((cellWidth - 20) / image.width, (cellHeight - 33) / image.height);
      const size = image.scale(scale);
      const x = left + (cellWidth - size.width) / 2;
      const y = top - (cellHeight + size.height - 15) / 2;
      page.drawImage(image, { x, y, ...size });
      page.drawRectangle({ x, y, ...size, borderColor: rgb(0.79, 0.83, 0.84), borderWidth: 0.5 });
      page.drawText(label, {
        font,
        size: 9,
        x: left + (cellWidth - font.widthOfTextAtSize(label, 9)) / 2,
        y: top - cellHeight + 6,
        color: rgb(0.08, 0.3, 0.27)
      });
      index++;
    },
    save: () => pdf.save()
  };
}
