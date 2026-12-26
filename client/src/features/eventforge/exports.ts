import { PDFDocument } from 'pdf-lib';
import {
  type Workspace,
  type Ticket,
  accents,
  seatNames,
  admissions,
  ticketPayload
} from '#shared/events';
import { paint } from '../studio/certificate-pdf';
import { download, surface, printPage, toBlob } from '../studio/files';
import { qr } from '../studio/qr';
import { workbook } from './excel';

export async function certificatePdf(e: Workspace, g: Ticket) {
  if (!g.certificate || !g.checked) return;
  const canvas = surface(1800, 1273);
  const url = window.location.origin + '/tools/certificates/verify/' + g.certificate;
  paint(
    canvas,
    {
      title: e.details.title,
      issuer: e.details.host,
      name: g.name,
      date: g.certificateDate ?? g.checked.slice(0, 10)
    },
    url
  );
  download('attendance.pdf', await printPage(canvas, 841.89, 595.28, url));
}
export async function ticketPdf(e: Workspace, g: Ticket) {
  if (!g.code) return;
  const d = e.details,
    canvas = surface(1120, 1560),
    ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 1120, 1560);
  ctx.fillStyle = accents[d.theme];
  ctx.fillRect(0, 0, 1120, 295);
  ctx.textAlign = 'center';
  const text = (value: string, y: number, size: number, color = '#212438') => {
    ctx.font = 'bold ' + size + 'px sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(value, 560, y, 994);
  };
  text(
    'EVENTFORGE   /   ADMIT ' + admissions(g) + (g.places ? '   /   SEAT ' + seatNames(g) : ''),
    85,
    32,
    'white'
  );
  text(d.title, 181, 65, 'white');
  text(d.host, 250, 32, 'white');
  text(g.name, 400, 58);
  text(
    new Date(d.start).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' }),
    490,
    34
  );
  text(d.venue, 557, 35);
  ctx.drawImage(qr(ticketPayload(e.id, g.code), 684), 218, 594);
  text(g.code, 1334, 32);
  text('Present this ticket at the entrance. Keep the code private.', 1450, 28);
  download('event-ticket.pdf', await printPage(canvas, 560, 780));
}
export async function report(e: Workspace, list: Ticket[], format: 'Excel' | 'PDF') {
  if (format === 'Excel') {
    const header = [
      'Event',
      'Name',
      'Email',
      'Status',
      'Seat',
      'Registered UTC',
      'Check-in UTC',
      'Razorpay link',
      'Rating',
      'Comment',
      ...e.details.questions.map((q) => q.label)
    ];
    const rows = list.map((g) => [
      e.details.title,
      g.name,
      g.email,
      g.checked ? 'Checked in' : g.status,
      g.places ? seatNames(g) : '',
      g.registered,
      g.checked ?? '',
      g.paymentId ?? '',
      String(g.review?.rating ?? ''),
      g.review?.comment ?? '',
      ...g.answers
    ]);
    download(
      'participants.xlsx',
      new Blob([new Uint8Array(workbook([header, ...rows]))], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      })
    );
    return;
  }
  const pdf = await PDFDocument.create();
  const pageSize = 30;
  const canvas = surface(1684, 1190),
    ctx = canvas.getContext('2d')!;
  for (let i = 0; i < list.length; i += pageSize) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 1684, 1190);
    ctx.fillStyle = accents[e.details.theme];
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(e.details.title, 50, 68, 1250);
    ctx.font = '24px sans-serif';
    ctx.fillText(
      'Page ' + (i / pageSize + 1) + ' / ' + Math.ceil(list.length / pageSize),
      1420,
      68
    );
    ctx.fillStyle = '#202331';
    const row = (fields: string[], y: number) =>
      fields.forEach((v, k) =>
        ctx.fillText(v, [50, 120, 500, 1080, 1300][k], y, [60, 365, 558, 205, 342][k])
      );
    row(['#', 'Name', 'Email', 'Status', 'Check-in (UTC)'], 135);
    ctx.font = '22px sans-serif';
    list
      .slice(i, i + pageSize)
      .forEach((g, j) =>
        row(
          [
            String(i + j + 1),
            (g.places ? seatNames(g) + ' · ' : '') + g.name,
            g.email,
            g.checked ? 'Checked in' : g.status,
            g.checked?.slice(0, 19).replace('T', ' ') ?? '—'
          ],
          177 + 32 * j
        )
      );
    const image = await pdf.embedPng(await (await toBlob(canvas)).arrayBuffer());
    pdf.addPage([842, 595]).drawImage(image, { x: 0, y: 0, width: 842, height: 595 });
  }
  download('participants.pdf', await pdf.save());
}
