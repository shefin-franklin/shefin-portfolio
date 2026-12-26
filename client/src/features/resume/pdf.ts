import { PDFDocument, StandardFonts, rgb, PDFHexString } from 'pdf-lib';
import { type Resume } from '#shared/resume';
import { browserText } from '../studio/browser-text.ts';
import { family, width, height, type Line } from './layout.ts';

export async function buildPdf(doc: Resume, pages: Line[][], photo?: Uint8Array) {
  const out = await PDFDocument.create();
  out.setTitle(doc.name + ' - Resume');
  out.setCreator('ResumeForge');
  const classic = doc.template === 'Classic';
  const normal = out.embedStandardFont(
    classic ? StandardFonts.TimesRoman : StandardFonts.Helvetica
  );
  const bold = out.embedStandardFont(
    classic ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold
  );
  for (const [index, lines] of pages.entries()) {
    const page = out.addPage([width, height]);
    if (index === 0 && photo) {
      const image = await out.embedJpg(photo);
      const pad = doc.template === 'Compact' ? 32 : 43;
      page.drawImage(image, { x: width - pad - 66, y: height - pad - 76, width: 66, height: 66 });
    }
    for (const line of lines) {
      const { text, x, size, rule, href } = line;
      const n = parseInt(line.color.slice(1), 16);
      const color = rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
      const y = height - line.y - size;
      if (rule) {
        page.drawLine({
          start: { x, y },
          end: { x: x + rule, y },
          color,
          thickness: line.thickness
        });
        continue;
      }
      const font = line.bold ? bold : normal;
      let w;
      let rasterized = false;
      try {
        w = font.widthOfTextAtSize(text, size);
      } catch {
        rasterized = true;
        w = await browserText(
          page,
          text,
          x,
          y,
          (line.bold ? 'bold ' : '') + size + 'px ' + family(doc),
          line.color
        );
      }
      if (!rasterized) page.drawText(text, { x, y, font, size, color });
      if (href) {
        const ref = out.context.register(
          out.context.obj({
            Type: 'Annot',
            Subtype: 'Link',
            Rect: [x, y - 2, x + w, y + size],
            Border: [0, 0, 0],
            A: {
              Type: 'Action',
              S: 'URI',
              URI: PDFHexString.of(
                Array.from(new TextEncoder().encode(href), (byte) =>
                  byte.toString(16).padStart(2, '0')
                ).join('')
              )
            }
          })
        );
        page.node.addAnnot(ref);
      }
    }
  }
  return out.save();
}
