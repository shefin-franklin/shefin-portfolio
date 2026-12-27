import type { CertificateBatch, CertificateRecord } from '#shared/certificates';
import { download, zip } from './files';
import { Sheet, publish } from './press';

const pine = '#103f39',
  brass = '#986524',
  gold = '#caa86c',
  paper = '#fffdf6';
const center = { align: 'center', color: pine } as const;

// Interlaced lines and a folded ribbon form a small engraved rosette.
function rosette(page: Sheet) {
  for (let i = 0; i < 14; i++) {
    let path = '';
    for (let j = 0; j <= 96; j++) {
      const a = (Math.PI * j) / 48;
      const r = 23 + 4 * Math.sin(a * 12 + i * 0.45);
      path +=
        (j ? 'L' : 'M') +
        (421 + r * Math.cos(a)).toFixed(2) +
        ' ' +
        (69 + r * Math.sin(a)).toFixed(2);
    }
    page.path(path, brass, 0.38);
  }
  page.path('M412 58H430V81L421 75L412 81Z', pine);
  page.path('M417 64H425M417 68H425', paper, 1);
}
function design(record: CertificateRecord, url?: string, attendance = false) {
  const page = new Sheet(842, 595);
  page.box(0, 0, 842, 595, paper);
  page.box(0, 0, 842, 12, pine);
  page.box(0, 583, 842, 12, pine);
  // Mirrored fine line ornaments use the outer corners only.
  for (const right of [true, false]) {
    for (const bottom of [true, false]) {
      const point = (x: number, y: number) => (right ? 842 - x : x) + ' ' + (bottom ? 595 - y : y);
      for (let n = 0; n < 21; n++) {
        page.path(
          'M' +
            point(0, 130 - n * 5) +
            'Q' +
            point(40 + n * 3, 14 + n * 3) +
            ' ' +
            point(160 - n * 6, 12),
          gold,
          0.45
        );
      }
    }
  }
  page.rule(80, 69, 290, gold);
  page.rule(472, 69, 290, gold);
  rosette(page);
  page.text('Certificate', 62, 101, 718, 58, { ...center, font: 'serif' });
  page.text(attendance ? 'OF ATTENDANCE' : 'OF RECOGNITION', 60, 170, 722, 13, {
    ...center,
    font: 'bold',
    color: brass
  });
  page.text('Presented to', 60, 209, 722, 17, { ...center, font: 'italic' });
  page.text(record.name || 'Recipient name', 86, 236, 670, 42, {
    ...center,
    font: 'serif',
    lines: 2,
    centerHeight: 86,
    leading: 1.04
  });
  page.rule(172, 330, 498, gold);
  page.text(attendance ? 'for attending' : 'in recognition of', 60, 347, 722, 16, {
    ...center,
    font: 'italic',
    color: brass
  });
  page.text(record.title || 'Achievement', 93, 375, 656, 21, { ...center, font: 'bold', lines: 2 });
  page.rule(80, 446, 682, gold);
  page.text('ISSUED BY', 82, 466, 298, 9, { color: brass, font: 'bold' });
  page.text(record.issuer || 'Issuing organisation', 82, 485, 294, 15, {
    color: pine,
    font: 'bold',
    lines: 3
  });
  page.text('DATE OF ISSUE', 401, 466, 127, 9, { color: brass, font: 'bold' });
  page.text(record.date || 'Issue date', 401, 485, 128, 14, { color: pine });
  if (url) {
    page.qr(url, 668, 451, 90);
    page.text('VERIFY', 535, 466, 123, 9, { font: 'bold', color: brass, align: 'right' });
    page.text('Scan or click', 530, 485, 128, 13, { align: 'right', color: pine });
    page.text('to view record', 530, 502, 128, 11, { align: 'right', color: pine });
    page.text(url, 86, 548, 670, 9, { ...center, font: 'mono' });
    page.link(530, 451, 230, 90, url);
    page.link(86, 541, 670, 26, url);
  } else {
    page.text('DRAFT', 561, 466, 175, 9, { font: 'bold', color: brass, align: 'right' });
    page.text('Not yet issued', 561, 485, 175, 14, { color: pine, align: 'right' });
  }
  return page;
}
export function paint(canvas: HTMLCanvasElement, record: CertificateRecord) {
  design(record).preview(canvas);
}
export function certificateFile(record: CertificateRecord, url: string, attendance = false) {
  return publish((attendance ? 'Attendance' : 'Certificate') + ' - ' + record.name, [
    design(record, url, attendance)
  ]);
}
const verificationUrl = (id: string) => window.location.origin + '/tools/certificates/verify/' + id;

export async function exportCertificates(
  batch: CertificateBatch,
  recipient?: CertificateBatch['recipients'][number]
) {
  const records = recipient ? [recipient] : batch.recipients;
  const sheets = records.map((r) => design({ ...batch, name: r.name }, verificationUrl(r.id)));
  const bytes = await publish(batch.title, sheets);
  download(recipient ? 'certificate-' + recipient.id + '.pdf' : 'certificate-batch.pdf', bytes);
}

export async function exportBatch(batch: CertificateBatch) {
  const files: Record<string, Uint8Array> = {};
  const links = [];
  for (const [i, recipient] of batch.recipients.entries()) {
    const url = verificationUrl(recipient.id);
    const file = 'certificate-' + String(i + 1).padStart(2, '0') + '.pdf';
    files[file] = await certificateFile({ ...batch, name: recipient.name }, url);
    links.push({ file, name: recipient.name, url });
  }
  files['verification-links.json'] = new TextEncoder().encode(JSON.stringify(links, null, 2));
  await zip('certificates.zip', files);
}
