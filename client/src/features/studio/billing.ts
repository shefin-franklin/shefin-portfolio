export type Party = { name: string; address: string; gstin: string };
export const emptyParty: Party = { name: '', address: '', gstin: '' };
export const emptyLine = { description: '', code: '', quantity: '1', price: '', rate: '18' };
export type Line = typeof emptyLine;
export type Invoice = {
  seller: Party;
  client: Party;
  number: string;
  date: string;
  due?: string;
  place: string;
  inter: boolean;
  items: Line[];
};
// Keep the paise as integers, even for totals that exceed the precision of decimal rupees.
export const money = (paise: number) =>
  (paise < 0 ? '-' : '') +
  '₹' +
  Math.floor(Math.abs(paise) / 100).toLocaleString('en-IN') +
  '.' +
  String(Math.abs(paise) % 100).padStart(2, '0');

// Price and percentage have at most two decimals. Work in paise and basis points.
function hundredths(value: string) {
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(value))
    throw Error('Use up to eight digits and two decimal places for prices and rates.');
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
export function totals(items: Line[], inter: boolean) {
  // Alternate odd paise across successive rows to avoid accumulating a bias.
  let unmatched = false;
  const rows = items.map((item) => {
    const qty = Number(item.quantity),
      unit = hundredths(item.price || '0'),
      rate = hundredths(item.rate || '0');
    if (
      !/^\d+$/.test(item.quantity) ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 9999 ||
      rate > 10000
    )
      throw Error('Use whole quantities from 1 to 9999 and GST rates from 0 to 100%.');
    const base = qty * unit;
    // Split before multiplication to stay within safe integer precision.
    const tax = Math.floor(base / 10000) * rate + Math.round(((base % 10000) * rate) / 10000);
    const cgst = inter ? 0 : Math.floor(tax / 2) + (unmatched ? tax % 2 : 0);
    if (tax % 2) unmatched = !unmatched;
    return {
      ...item,
      unit,
      base,
      tax,
      cgst,
      sgst: inter ? 0 : tax - cgst,
      igst: inter ? tax : 0,
      total: base + tax
    };
  });
  const sum = (key: 'base' | 'cgst' | 'sgst' | 'igst' | 'total') =>
    rows.reduce((n, r) => n + r[key], 0);
  return {
    rows,
    base: sum('base'),
    cgst: sum('cgst'),
    sgst: sum('sgst'),
    igst: sum('igst'),
    total: sum('total')
  };
}
