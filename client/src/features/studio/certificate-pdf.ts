import type { CertificateBatch, CertificateRecord } from '#shared/certificates';
import { surface, printPage, zip } from './files';
import { qr } from './qr';

export function paint(canvas: HTMLCanvasElement, record: CertificateRecord, url?: string) {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, 1800, 1273);
  ctx.strokeStyle = '#123c39';
  ctx.lineWidth = 10;
  ctx.strokeRect(48, 48, 1704, 1177);
  ctx.strokeStyle = '#b0803e';
  ctx.lineWidth = 2;
  ctx.strokeRect(70, 70, 1660, 1133);
  ctx.textAlign = 'center';
  function line(text: string, y: number, font: string, color = '#123c39', width = 1500) {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(text, 900, y, width);
  }
  line('C E R T I F I C A T E', 230, 'bold 76px serif');
  line('Presented to', 380, 'italic 50px serif', '#906128');
  line(record.name || 'Recipient name', 526, 'bold 98px serif');
  ctx.fillStyle = '#b0803e';
  ctx.fillRect(530, 595, 740, 3);
  line('in recognition of', 688, 'italic 42px serif', '#906128');
  line(record.title || 'Achievement', 795, 'bold 58px serif');
  line(record.issuer || 'Issuing organisation', 925, '40px sans-serif', '#123c39', 1050);
  line(record.date || 'Issue date', 998, '32px sans-serif');
  if (url) {
    ctx.drawImage(qr(url, 270), 1430, 900);
    line(url, 1120, '24px sans-serif', '#123c39', 980);
  } else line('DRAFT   /   NOT ISSUED', 1130, 'bold 26px sans-serif', '#906128');
}
export async function exportBatch(batch: CertificateBatch) {
  const canvas = surface(1800, 1273);
  const files: Record<string, Uint8Array> = {};
  const links = [];
  for (const [i, recipient] of batch.recipients.entries()) {
    const url = window.location.origin + '/tools/certificates/verify/' + recipient.id;
    const file = 'certificate-' + String(i + 1).padStart(2, '0') + '.pdf';
    paint(canvas, { ...batch, name: recipient.name }, url);
    files[file] = await printPage(canvas, 841.89, 595.28, url);
    links.push({ file, name: recipient.name, url });
  }
  files['verification-links.json'] = new TextEncoder().encode(JSON.stringify(links, null, 2));
  await zip('certificates.zip', files);
}
