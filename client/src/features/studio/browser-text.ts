import type { PDFPage } from 'pdf-lib';
import { surface, toBlob } from './files.ts';

// Shape scripts missing from PDF standard fonts locally. Measure the actual
// ink bounds to keep overhangs, combining marks and descenders intact.
export async function browserText(
  page: PDFPage,
  text: string,
  x: number,
  baseline: number,
  font: string,
  color: string
) {
  const scale = 4;
  const canvas = surface(1, 1);
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const left = Math.max(metrics.actualBoundingBoxLeft, 0) + 1;
  const right = Math.max(metrics.actualBoundingBoxRight, metrics.width) + 1;
  const top = metrics.actualBoundingBoxAscent + 1;
  const bottom = metrics.actualBoundingBoxDescent + 1;
  canvas.width = Math.ceil((left + right) * scale);
  canvas.height = Math.ceil((top + bottom) * scale);
  ctx.scale(scale, scale);
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(text, left, top);
  const image = await page.doc.embedPng(await (await toBlob(canvas)).arrayBuffer());
  page.drawImage(image, {
    x: x - left,
    y: baseline + top - canvas.height / scale,
    width: canvas.width / scale,
    height: canvas.height / scale
  });
  return metrics.width;
}
