import { ink, muted, Sheet, publish } from './press';
import { money, totals, type Invoice, type Party } from './billing';

const accent = '#075b51',
  tint = '#edf5f2',
  white = '#ffffff';
const amount = (paise: number) => money(paise).slice(1);

export async function invoicePdf(invoice: Invoice) {
  const bill = totals(invoice.items, invoice.inter);
  // Compute tax once so rounding of odd paise carries across page breaks.
  const sheets: Sheet[] = [];
  const count = Math.ceil(bill.rows.length / 8);
  for (let index = 0; index < count; index++) {
    const page = new Sheet(595.28, 841.89);
    sheets.push(page);
    const rows = bill.rows.slice(index * 8, index * 8 + 8);
    const label = (v: string, x: number, y: number, w: number) =>
      page.text(v, x, y, w, 8.5, { color: accent, font: 'bold' });
    const right = (
      v: string,
      x: number,
      y: number,
      w: number,
      size = 10,
      bold = false,
      color = ink
    ) => page.text(v, x, y, w, size, { align: 'right', font: bold ? 'bold' : 'sans', color });
    page.box(0, 0, page.width, 6, accent);
    page.text('Tax invoice', 35, 32, 295, 33, { font: 'bold' });
    right(invoice.number, 338, 34, 222, 16, true, accent);
    right('Issued  ' + invoice.date, 328, 58, 232, 10, false, muted);
    if (invoice.due) right('Due  ' + invoice.due, 328, 72, 232, 10, true, accent);
    page.rule(35, 91, 525, accent, 1.3);
    function party(p: Party, x: number, title: string) {
      label(title, x, 110, 244);
      page.text(p.name, x, 127, 243, 14, { font: 'bold', lines: 2, leading: 1.08 });
      page.text(p.address, x, 163, 243, 10, { color: muted, lines: 3 });
      page.text(p.gstin ? 'GSTIN  ' + p.gstin : 'Unregistered', x, 208, 243, 9, { font: 'mono' });
    }
    party(invoice.seller, 35, 'FROM');
    party(invoice.client, 313, 'BILL TO');
    page.box(35, 237, 525, 29, tint);
    page.text('Place of supply   /   ' + invoice.place, 44, 246, 354, 9.5);
    right(
      invoice.inter ? 'Interstate  ·  IGST' : 'Intrastate  ·  CGST + SGST',
      402,
      246,
      149,
      9,
      true,
      accent
    );
    label('ITEMS', 35, 284, 190);
    right('All amounts in INR', 340, 284, 220, 9, false, muted);
    page.box(35, 302, 525, 25, ink);
    const columns = [
      ['Description', 44, 128],
      ['Qty', 177, 24],
      ['Unit price', 207, 61],
      ['Taxable', 274, 73],
      ['GST', 353, 37],
      ['Tax', 396, 71],
      ['Amount', 473, 78]
    ] as const;
    columns.forEach(([v, x, w], i) =>
      page.text(v, x, 310, w, 8.5, { font: 'bold', align: i ? 'right' : 'left', color: white })
    );
    const rowHeight = Math.min(54, 320 / rows.length);
    rows.forEach((r, i) => {
      const y = 327 + i * rowHeight;
      const h = page.text(r.description, 44, y + 5, 128, 10, {
        lines: 3,
        leading: 1.1,
        centerHeight: rowHeight - 18,
        font: 'bold'
      });
      page.text('HSN/SAC  ' + r.code, 44, y + 5 + (rowHeight - 18 + h) / 2 + 1, 128, 7.5, {
        color: muted
      });
      const cells = [
        '',
        r.quantity,
        amount(r.unit),
        amount(r.base),
        r.rate + '%',
        amount(r.tax),
        amount(r.total)
      ];
      columns.forEach(([, x, w], j) => {
        if (j) right(cells[j], x, y + rowHeight / 2 - 6, w, 9.5, j === 6);
      });
      page.rule(35, y + rowHeight, 525);
    });
    const start = 327 + rows.length * rowHeight + 16;
    if (index < count - 1) {
      right('Continued on the next page', 300, start, 260, 11, true, accent);
    } else {
      const entries: [string, number][] = [['Taxable value', bill.base]];
      if (invoice.inter) entries.push(['IGST', bill.igst]);
      else entries.push(['CGST', bill.cgst], ['SGST', bill.sgst]);
      label('TAX TREATMENT', 35, start, 200);
      page.text(
        invoice.inter
          ? 'Interstate supply. IGST applies at the listed rate.'
          : 'Intrastate supply. The listed rate is split equally between CGST and SGST.',
        35,
        start + 16,
        201,
        9.5,
        { lines: 4, color: muted, leading: 1.38 }
      );
      entries.forEach(([v, n], i) => {
        page.text(v, 305, start + i * 18, 112, 10, { color: muted });
        right(amount(n), 420, start + i * 18, 130, 10);
      });
      const totalY = start + entries.length * 18 + 6;
      page.box(290, totalY, 270, 39, accent);
      page.text('Total due', 304, totalY + 12, 76, 12, { font: 'bold', color: white });
      right('INR  ' + amount(bill.total), 382, totalY + 11, 166, 14, true, white);
    }
    page.rule(35, 789, 525);
    page.text('Invoice  /  ' + invoice.number, 35, 800, 225, 9, { color: muted });
    page.text('Page ' + (index + 1) + ' of ' + count, 240, 800, 115, 9, {
      align: 'center',
      color: muted
    });
    if (index === count - 1) right('Authorised signatory', 315, 800, 245, 9, false, muted);
  }
  return publish('Tax invoice ' + invoice.number, sheets);
}
