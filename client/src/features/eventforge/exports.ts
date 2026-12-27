import {
  type Workspace,
  type Ticket,
  accents,
  seatNames,
  admissions,
  ticketPayload
} from '#shared/events';
import { certificateFile } from '../studio/certificate-pdf';
import { download } from '../studio/files';
import { ink, muted, Sheet, publish } from '../studio/press';
import { workbook } from './excel';

export async function certificatePdf(e: Workspace, g: Ticket) {
  if (!g.certificate || !g.checked) return;
  const url = window.location.origin + '/tools/certificates/verify/' + g.certificate;
  download(
    'attendance.pdf',
    await certificateFile(
      {
        title: e.details.title,
        issuer: e.details.host,
        name: g.name,
        date: g.certificateDate ?? g.checked.slice(0, 10)
      },
      url,
      true
    )
  );
}

const white = '#ffffff',
  pale = '#f2f5f7';
export async function ticketPdf(e: Workspace, g: Ticket) {
  if (!g.code) return;
  const d = e.details,
    accent = accents[d.theme];
  const page = new Sheet(396, 664);
  const qty = admissions(g);
  const timeZone = d.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const start = new Date(d.start);
  const date = start.toLocaleDateString('en-GB', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const time = start.toLocaleTimeString('en-US', { timeZone, timeStyle: 'short' });
  const label = (value: string, x: number, y: number, w: number) =>
    page.text(value, x, y, w, 8.5, { color: accent, font: 'bold' });
  page.box(0, 0, 396, 144, accent);
  for (let j = 0; j < 23; j++) {
    page.path(
      `M ${198 + j * 4} 144 C ${283 + j * 3} ${135 - 6 * j} ${322 + j} ${-58 + 7 * j} 396 ${54 - 2 * j}`,
      '#ffffff',
      0.32
    );
  }
  page.text('EVENTFORGE    /    ENTRY PASS', 25, 20, 220, 9, { color: white, font: 'bold' });
  page.text(date, 24, 47, 240, 21, { color: white, font: 'bold' });
  page.text(time + '   ·   ' + timeZone, 25, 79, 214, 11, { color: white });
  page.text(d.category.toUpperCase(), 25, 116, 161, 9, { color: white, font: 'bold' });
  page.text(d.title, 25, 163, 346, 23, { font: 'bold', lines: 2, leading: 1.1 });
  page.text('Hosted by ' + d.host, 25, 218, 346, 11, { color: muted, lines: 2 });
  page.rule(25, 254, 346);
  label('VENUE', 25, 266, 346);
  page.text(d.venue, 25, 281, 346, 12, { lines: 3 });
  label('BOOKED BY', 25, 333, 254);
  page.text(g.name, 25, 348, 268, 14, { lines: 2, font: 'bold' });
  page.box(308, 327, 63, 55, accent);
  page.text('ADMIT', 308, 334, 63, 8.5, { align: 'center', color: white, font: 'bold' });
  page.text(String(qty), 308, 346, 63, 25, { align: 'center', color: white, font: 'bold' });
  page.box(25, 393, 346, 29, pale);
  page.text(g.places ? 'Seats   /   ' + seatNames(g) : 'General admission', 34, 402, 328, 11, {
    color: accent,
    font: 'bold'
  });
  for (let x = 0; x < 396; x += 8) page.rule(x, 442, 4, '#97a6b1', 0.8);
  page.qr(ticketPayload(e.id, g.code), 117, 450, 162);
  page.text(g.code, 18, 616, 360, 10, { align: 'center', font: 'mono' });
  page.text(
    qty > 1
      ? 'Enter together. This pass can only be scanned once.'
      : 'Single entry. Keep this code private.',
    16,
    637,
    364,
    10,
    { align: 'center', color: muted }
  );
  download('event-ticket.pdf', await publish('Entry pass - ' + d.title, [page]));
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
  const accent = accents[e.details.theme];
  const pages: Sheet[] = [];
  const count = (filter: (g: Ticket) => boolean) =>
    list.reduce((sum, g) => sum + (filter(g) ? admissions(g) : 0), 0);
  const metrics = [
    ['Bookings', list.length],
    ['Confirmed seats', count((g) => g.status === 'confirmed')],
    ['Checked in', count((g) => !!g.checked)],
    ['On waitlist', count((g) => g.status === 'waiting')],
    ['Awaiting payment', count((g) => g.status === 'payment')]
  ] as const;
  const pageSize = 13;
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  for (let i = 0; i < list.length; i += pageSize) {
    const page = new Sheet(842, 595);
    pages.push(page);
    page.box(0, 0, 842, 5, accent);
    page.text('EVENTFORGE    /    ATTENDANCE REPORT', 32, 23, 480, 9, {
      color: accent,
      font: 'bold'
    });
    page.text('Generated ' + stamp, 524, 23, 286, 9, { color: muted, align: 'right' });
    page.text(e.details.title, 32, 41, 778, 22, { font: 'bold', lines: 2, leading: 1.08 });
    page.box(32, 95, 778, 47, pale);
    metrics.forEach(([name, value], index) => {
      const x = 44 + index * 155;
      if (index) page.box(x - 12, 104, 1, 30, '#dce3e6');
      page.text(name.toUpperCase(), x, 103, 134, 8, { color: muted, font: 'bold' });
      page.text(String(value), x, 115, 134, 17, { color: accent, font: 'bold' });
    });
    const columns = [
      ['#', 40, 24],
      ['Booking contact', 72, 155],
      ['Email', 237, 215],
      ['Seats', 461, 99],
      ['Status', 572, 83],
      ['Check-in (UTC)', 664, 138]
    ] as const;
    page.box(32, 156, 778, 23, ink);
    columns.forEach(([label, x, w]) =>
      page.text(label, x, 163, w, 9, { font: 'bold', color: white })
    );
    list.slice(i, i + pageSize).forEach((g, j) => {
      const y = 179 + j * 28;
      if (j % 2) page.box(32, y, 778, 28, '#f5f7f9');
      const state = g.checked
        ? 'Checked in'
        : g.status === 'payment'
          ? 'Payment due'
          : g.status === 'waiting'
            ? 'Waitlisted'
            : 'Confirmed';
      const fields = [
        String(i + j + 1),
        g.name,
        g.email,
        seatNames(g) || (g.status === 'waiting' ? '—' : 'General'),
        state,
        g.checked?.slice(0, 19).replace('T', ' ') ?? '—'
      ];
      columns.forEach(([, x, w], index) => {
        const wrap = index >= 1 && index <= 3;
        const strong = index === 4;
        const color = strong
          ? g.checked
            ? '#006353'
            : g.status === 'confirmed'
              ? accent
              : '#8c5319'
          : ink;
        page.text(fields[index], x, y + 1, w, 9.5, {
          lines: wrap ? 3 : 1,
          leading: 1.08,
          font: strong ? 'bold' : 'sans',
          color,
          centerHeight: 26
        });
      });
    });
    page.rule(32, 555, 778);
    page.text('Private roster   /   Totals cover the exported bookings only.', 32, 566, 555, 9, {
      color: muted
    });
    page.text(
      'Page ' + pages.length + ' of ' + Math.ceil(list.length / pageSize),
      616,
      566,
      194,
      9,
      { font: 'bold', align: 'right' }
    );
  }
  if (!pages.length) throw Error('No bookings to export.');
  download('participants.pdf', await publish('Attendance report - ' + e.details.title, pages));
}

export async function poster(e: Workspace, url: string) {
  const d = e.details,
    accent = accents[d.theme];
  const page = new Sheet(595, 842);
  const timeZone = d.timeZone ?? 'UTC';
  const date = new Date(d.start).toLocaleString('en-GB', {
    timeZone,
    dateStyle: 'full',
    timeStyle: 'short'
  });
  const label = (value: string, y: number) =>
    page.text(value, 38, y, 510, 11, { font: 'bold', color: accent });
  page.box(0, 0, 595, 335, accent);
  for (let i = 0; i < 29; i++) {
    page.path(
      `M 0 ${263 + i * 2} C 160 ${440 - i * 9} 355 ${170 + i * 7} 595 ${280 + i}`,
      white,
      0.42
    );
  }
  page.text(d.category.toUpperCase(), 38, 39, 315, 12, { font: 'bold', color: white });
  page.text(d.price ? 'INR ' + d.price.toLocaleString('en-IN') : 'Free entry', 362, 36, 195, 16, {
    align: 'right',
    font: 'bold',
    color: white
  });
  page.text(d.title, 36, 65, 522, 45, {
    font: 'bold',
    lines: 4,
    leading: 1.05,
    color: white,
    centerHeight: 180
  });
  label('HOSTED BY', 363);
  page.text(d.host, 38, 385, 519, 20, { lines: 2, font: 'bold' });
  label('STARTS', 451);
  page.text(date + ' · ' + timeZone, 38, 473, 519, 18, { font: 'bold', lines: 2 });
  label('VENUE', 535);
  page.text(d.venue, 38, 558, 519, 16, { lines: 3 });
  page.rule(38, 641, 519, accent);
  page.text('Explore the event', 38, 685, 333, 26, { font: 'bold', color: accent });
  page.text('Scan or click to see availability and registration details.', 38, 727, 325, 14, {
    lines: 2
  });
  page.text(url, 38, 781, 335, 10, { font: 'mono', lines: 2 });
  page.qr(url, 397, 654, 162);
  page.link(38, 654, 521, 162, url);
  download('event-poster.pdf', await publish('Event poster - ' + d.title, [page]));
}

export async function doorList(e: Workspace, list: Ticket[]) {
  const guests = list.filter((g) => g.status === 'confirmed' && !g.checked);
  if (!guests.length) throw Error('No confirmed bookings awaiting check-in in this selection.');
  const sheets: Sheet[] = [];
  const accent = accents[e.details.theme],
    limit = 16;
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  for (let start = 0; start < guests.length; start += limit) {
    const page = new Sheet(595, 842);
    sheets.push(page);
    page.box(0, 0, 595, 6, accent);
    page.text('EVENTFORGE / DOOR LIST', 32, 28, 265, 10, { font: 'bold', color: accent });
    page.text(stamp, 310, 28, 253, 10, { align: 'right', color: muted });
    page.text(e.details.title, 32, 52, 531, 21, { lines: 2, font: 'bold' });
    page.text(
      'Confirmed bookings awaiting check-in · ' + guests.length + ' matching bookings',
      32,
      115,
      531,
      11
    );
    page.box(32, 140, 531, 25, ink);
    const columns = [
      ['#', 39, 29],
      ['Booking name', 72, 163],
      ['Admit', 246, 34],
      ['Seats', 291, 105],
      ['Time / signature', 405, 146]
    ] as const;
    columns.forEach(([title, x, w]) =>
      page.text(title, x, 148, w, 9, { font: 'bold', color: white })
    );
    guests.slice(start, start + limit).forEach((g, j) => {
      const y = 165 + j * 37;
      const fields = [
        String(start + j + 1),
        g.name,
        String(admissions(g)),
        seatNames(g) || 'General'
      ];
      fields.forEach((value, k) =>
        page.text(value, columns[k][1], y + 2, columns[k][2], 10, {
          centerHeight: 33,
          lines: 3,
          font: k === 1 ? 'bold' : 'sans'
        })
      );
      page.rule(32, y + 37, 531);
    });
    page.text(
      'Private · Printed snapshot only. Record each arrival in EventForge.',
      32,
      786,
      417,
      10,
      { color: muted }
    );
    page.text(
      'Page ' + sheets.length + ' of ' + Math.ceil(guests.length / limit),
      452,
      786,
      111,
      10,
      { align: 'right', font: 'bold' }
    );
  }
  download('door-list.pdf', await publish('Door list - ' + e.details.title, sheets));
}
