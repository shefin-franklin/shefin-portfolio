import { surface, printPage } from './files';
import { money, totals, type Invoice, type Party } from './billing';

export async function invoicePdf(invoice: Invoice) {
  const canvas = surface(1654, 2339);
  const ctx = canvas.getContext('2d')!;
  const bill = totals(invoice.items, invoice.inter);
  const ink = '#172a42',
    muted = '#455b6a',
    accent = '#085849';
  function text(
    value: string,
    x: number,
    y: number,
    width: number,
    size = 29,
    color = ink,
    right = false
  ) {
    ctx.fillStyle = color;
    ctx.font = size + 'px sans-serif';
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillText(value, x, y, width);
  }
  function block(y: number, h: number, colour: string) {
    ctx.fillStyle = colour;
    ctx.fillRect(90, y, 1474, h);
  }
  function party(p: Party, x: number, label: string) {
    text(label, x, 340, 680, 24, accent);
    text(p.name, x, 398, 680, 38);
    text(p.address, x, 449, 680, 27, muted);
    text(p.gstin ? 'GSTIN ' + p.gstin : 'Unregistered', x, 500, 680, 27, muted);
  }
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  text('TAX INVOICE', 90, 185, 720, 76, accent);
  text(invoice.number, 1564, 143, 680, 42, ink, true);
  text(invoice.date, 1564, 194, 650, 30, muted, true);
  block(250, 4, accent);
  party(invoice.seller, 90, 'FROM');
  party(invoice.client, 850, 'BILL TO');
  text(
    'Place of supply  ·  ' +
      invoice.place +
      '    /    ' +
      (invoice.inter ? 'Interstate' : 'Intrastate'),
    90,
    600,
    1474
  );
  block(660, 78, ink);
  const columns = [
    ['Description / HSN or SAC', 110, 394],
    ['Qty', 585, 75],
    ['Price', 790, 190],
    ['Taxable', 1010, 205],
    ['GST', 1110, 94],
    ['Tax', 1310, 190],
    ['Amount', 1542, 220]
  ] as const;
  columns.forEach(([label, x, w], i) => text(label, x, 709, w, 25, 'white', i > 0));
  bill.rows.forEach((r, i) => {
    const y = 794 + i * 105;
    const cells = [
      r.description,
      r.quantity,
      money(r.unit),
      money(r.base),
      r.rate + '%',
      money(r.tax),
      money(r.total)
    ];
    columns.forEach(([, x, w], j) => text(cells[j], x, y, w, 28, ink, j > 0));
    text(r.code, 110, y + 34, 360, 22, muted);
    block(y + 52, 1, '#ccd4da');
  });
  const lines: [string, number][] = [['Taxable value', bill.base]];
  if (invoice.inter) lines.push(['IGST', bill.igst]);
  else lines.push(['CGST', bill.cgst], ['SGST', bill.sgst]);
  lines.forEach(([title, value], i) => {
    text(title, 864, 1680 + i * 68, 320);
    text(money(value), 1542, 1680 + i * 68, 360, 31, ink, true);
  });
  block(1890, 120, accent);
  text('Total due  ·  INR', 116, 1967, 650, 42, 'white');
  text(money(bill.total), 1530, 1967, 820, 44, 'white', true);
  text(
    invoice.inter
      ? 'GST applied as IGST.'
      : 'GST split between CGST and SGST at half the listed rate each.',
    90,
    2090,
    1474,
    27,
    muted
  );
  text('Authorised signatory', 1542, 2240, 620, 28, muted, true);
  return printPage(canvas, 595.28, 841.89);
}
