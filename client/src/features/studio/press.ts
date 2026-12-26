import { encode } from 'uqr';
import { surface } from './files.ts';
import { browserText } from './browser-text.ts';
import { wrap } from './wrap.ts';

export const ink = '#172732',
  muted = '#516571',
  line = '#d7dfe1';
type Font = 'sans' | 'bold' | 'serif' | 'italic' | 'mono';
type TextOptions = {
  font?: Font;
  color?: string;
  align?: 'left' | 'center' | 'right';
  lines?: number;
  leading?: number;
  centerHeight?: number;
};
type Mark =
  | {
      kind: 'text';
      value: string;
      align: TextOptions['align'];
      x: number;
      y: number;
      width: number;
      size: number;
      color: string;
      font: Font;
    }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; color: string }
  | { kind: 'path'; path: string; color: string; stroke?: number }
  | { kind: 'link'; x: number; y: number; width: number; height: number; url: string };
function cssFont(font: Font, size: number) {
  const family =
    font === 'serif' || font === 'italic'
      ? '"Times New Roman", serif'
      : font === 'mono'
        ? '"Courier New", monospace'
        : 'Arial, sans-serif';
  return (font === 'bold' ? 'bold ' : font === 'italic' ? 'italic ' : '') + size + 'px ' + family;
}

// Coordinates are points from the top left. The certificate preview and its PDF
// use the same fitted lines and artwork, independent of device resolution.
export class Sheet {
  readonly marks: Mark[] = [];
  readonly width: number;
  readonly height: number;
  private readonly context: CanvasRenderingContext2D;
  constructor(width: number, height: number, context = surface(1, 1).getContext('2d')!) {
    this.width = width;
    this.height = height;
    this.context = context;
  }
  box(x: number, y: number, width: number, height: number, color: string) {
    this.marks.push({ kind: 'rect', x, y, width, height, color });
  }
  rule(x: number, y: number, width: number, color = line, weight = 0.65) {
    this.box(x, y, width, weight, color);
  }
  path(path: string, color: string, stroke?: number) {
    this.marks.push({ kind: 'path', path, color, stroke });
  }
  link(x: number, y: number, width: number, height: number, url: string) {
    this.marks.push({ kind: 'link', x, y, width, height, url });
  }
  text(
    input: string,
    x: number,
    y: number,
    width: number,
    size: number,
    options: TextOptions = {}
  ) {
    const { font = 'sans', color = ink, align = 'left', lines = 1, leading = 1.22 } = options;
    const value = input.replace(/\s+/g, ' ').trim();
    if (!value) return 0;
    const ctx = this.context;
    ctx.font = cssFont(font, 100);
    const measure = (v: string) => ctx.measureText(v).width / 100;
    const length = measure(value);
    let rows = [value];
    if (lines > 1 && length * size > width) {
      rows = wrap(value, width / size, measure);
      const fits = (count: number, points: number) =>
        count <= lines && count * points * leading <= (options.centerHeight ?? Infinity);
      if (!fits(rows.length, size)) {
        let lo = 0,
          hi = size;
        for (let i = 0; i < 10; i++) {
          const middle = (lo + hi) / 2;
          if (fits(wrap(value, width / middle, measure).length, middle)) lo = middle;
          else hi = middle;
        }
        size = lo;
        rows = wrap(value, width / size, measure);
      }
    } else if (length * size > width) size = width / length;
    if (options.centerHeight) {
      size = Math.min(size, options.centerHeight / (leading * rows.length));
      y += (options.centerHeight - leading * rows.length * size) / 2;
    }
    for (const [i, row] of rows.entries()) {
      const w = measure(row) * size;
      this.marks.push({
        kind: 'text',
        value: row,
        align,
        x: x + (align === 'right' ? width - w : align === 'center' ? (width - w) / 2 : 0),
        y: y + size * (0.85 + i * leading),
        width: w,
        size,
        font,
        color
      });
    }
    return size * rows.length * leading;
  }
  qr(value: string, x: number, y: number, width: number) {
    const { data, size } = encode(value, { border: 4, ecc: 'M' });
    this.box(x, y, width, width, '#ffffff');
    const unit = width / size;
    const xx = (i: number) => (x + i * unit).toFixed(3),
      yy = (i: number) => (y + i * unit).toFixed(3);
    let path = '';
    for (const [r, row] of data.entries()) {
      for (let i = 0; i < size; i++) {
        if (!row[i]) continue;
        const start = i;
        while (row[i + 1]) i++;
        path +=
          'M' + xx(start) + ' ' + yy(r) + 'H' + xx(i + 1) + 'V' + yy(r + 1) + 'H' + xx(start) + 'Z';
      }
    }
    this.path(path, '#101820');
  }
  preview(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')!;
    ctx.save();
    ctx.scale(canvas.width / this.width, canvas.height / this.height);
    for (const mark of this.marks) {
      if (mark.kind === 'link') continue;
      ctx.fillStyle = mark.color;
      if (mark.kind === 'rect') ctx.fillRect(mark.x, mark.y, mark.width, mark.height);
      if (mark.kind === 'text') {
        ctx.font = cssFont(mark.font, mark.size);
        ctx.fillText(mark.value, mark.x, mark.y);
      }
      if (mark.kind === 'path') {
        const shape = new Path2D(mark.path);
        if (mark.stroke) {
          ctx.strokeStyle = mark.color;
          ctx.lineWidth = mark.stroke;
          ctx.stroke(shape);
        } else {
          // This is CanvasRenderingContext2D.fill(Path2D), not Array.fill().
          // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type
          ctx.fill(shape);
        }
      }
    }
    ctx.restore();
  }
}

// Use selectable text for standard glyphs. Shape other scripts in the browser
// and embed just those lines, without sending names to a font service.
export async function publish(title: string, sheets: Sheet[]) {
  const { PDFDocument, StandardFonts, rgb, PDFString } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  const fonts = {
    sans: StandardFonts.Helvetica,
    bold: StandardFonts.HelveticaBold,
    serif: StandardFonts.TimesRoman,
    italic: StandardFonts.TimesRomanItalic,
    mono: StandardFonts.Courier
  };
  const cache = new Map<Font, import('pdf-lib').PDFFont>();
  for (const sheet of sheets) {
    const { width, height } = sheet;
    const page = doc.addPage([width, height]);
    for (const m of sheet.marks) {
      if (m.kind === 'link') {
        const bottom = height - m.y - m.height;
        page.node.addAnnot(
          doc.context.register(
            doc.context.obj({
              Type: 'Annot',
              Subtype: 'Link',
              Rect: [m.x, bottom, m.x + m.width, bottom + m.height],
              Border: [0, 0, 0],
              A: { Type: 'Action', S: 'URI', URI: PDFString.of(m.url) }
            })
          )
        );
        continue;
      }
      const n = parseInt(m.color.slice(1), 16);
      const color = rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
      if (m.kind === 'rect')
        page.drawRectangle({
          x: m.x,
          y: height - m.y - m.height,
          width: m.width,
          height: m.height,
          color
        });
      if (m.kind === 'path')
        page.drawSvgPath(m.path, {
          x: 0,
          y: height,
          ...(m.stroke ? { borderColor: color, borderWidth: m.stroke } : { color })
        });
      if (m.kind !== 'text') continue;
      const font = cache.get(m.font) ?? doc.embedStandardFont(fonts[m.font]);
      cache.set(m.font, font);
      let w;
      try {
        w = font.widthOfTextAtSize(m.value, m.size);
      } catch {
        await browserText(page, m.value, m.x, height - m.y, cssFont(m.font, m.size), m.color);
        continue;
      }
      const size = w > m.width ? (m.size * m.width) / w : m.size;
      const spare = Math.max(0, m.width - w);
      const x = m.x + (m.align === 'right' ? spare : m.align === 'center' ? spare / 2 : 0);
      page.drawText(m.value, { x, y: height - m.y, font, size, color });
    }
  }
  return doc.save();
}
