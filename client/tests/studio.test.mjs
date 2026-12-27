import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pages, retainedPages, selectionError } from '../src/features/studio/pages.ts';
import { parseRoster } from '../src/features/studio/roster.ts';
import { vcard, blankContact } from '../src/features/studio/contact.ts';
import { totals, emptyLine } from '../src/features/studio/billing.ts';

test('page removal keeps source order and prevents empty outputs', () => {
  assert.deepEqual(retainedPages('4,2-3,2', 5), [0, 4]);
  for (const v of ['', '1-5', '6']) assert.throws(() => retainedPages(v, 5));
});
test('PDF selections preserve order and reject malformed or unbounded ranges', () => {
  assert.deepEqual(pages('4, 1-2,2', 4), [3, 0, 1]);
  assert.deepEqual(pages('', 2), [0, 1]);
  for (const input of ['0', '3-2', '-2', '1-99999999', '2,', '3.5'])
    assert.throws(() => pages(input, 4));
});
test('PDF selections reject empty files and enforce aggregate limits before preview', () => {
  const max = 50 * 1024 ** 2;
  assert.equal(selectionError([{ size: max }]), '');
  assert.ok(selectionError([{ size: max }, { size: 1 }]));
  assert.ok(selectionError([{ size: 0 }]));
  const files = Array.from({ length: 20 }, () => ({ size: 10 }));
  assert.equal(selectionError(files), '');
  assert.ok(selectionError([...files, { size: 10 }]));
});
test('CSV reads only names, accepts quoted commas and rejects invalid rows', () => {
  assert.deepEqual(parseRoster('\uFEFFName,Other\r\n"Adams, Alex",private\r\nJosé,x\r\n'), [
    'Adams, Alex',
    'José'
  ]);
  for (const input of [
    'Name',
    'Name,Name\nX,Y',
    'name,other\n,private',
    'name\none,two',
    'name\n"unfinished',
    'name\n' + 'a\n'.repeat(51)
  ])
    assert.throws(() => parseRoster(input));
});
test('contact files escape delimiters and fold UTF-8 text at 75 bytes', () => {
  const name = 'É'.repeat(50);
  const file = vcard({ ...blankContact, name, company: 'A,B;C\nD' });
  assert.ok(file.endsWith('END:VCARD\r\n'));
  assert.ok(file.includes('ORG:A\\,B\\;C\\nD'));
  assert.ok(file.replaceAll('\r\n ', '').includes('FN:' + name));
  for (const line of file.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
});
test('GST entries balance down to the paise for both tax treatments', () => {
  const items = [
    { ...emptyLine, price: '100.10', quantity: '3' },
    { ...emptyLine, price: '0.05', rate: '18' }
  ];
  const local = totals(items, false),
    interstate = totals(items, true);
  assert.equal(local.base, 30035);
  assert.equal(local.total, 35441);
  assert.equal(local.total, local.cgst + local.sgst + local.base);
  assert.equal(interstate.igst, 5406);
  assert.equal(interstate.total, local.total);
  assert.equal(interstate.cgst + interstate.sgst, 0);
  assert.equal(totals([{ ...emptyLine, price: '200', rate: '0.25' }], true).igst, 50);
  assert.throws(() => totals([{ ...emptyLine, price: '2.345' }], true));
});

import { validPhone } from '#shared/content-lines';
import { printDensity } from '../src/features/studio/density.ts';
test('Contact numbers need digits and optional blank fields are omitted', () => {
  for (const v of ['-----', '+++++', '90+12345678', '1234567890123456'])
    assert.equal(validPhone(v), false);
  assert.equal(validPhone('+91 90000 00000'), true);
  assert.doesNotMatch(vcard({ ...blankContact, phone: '   ', role: ' ' }), /TEL;|TITLE:/);
  assert.throws(() => parseRoster('name\nA\u202eB'));
});
test('Odd tax amounts do not accumulate in one GST component', () => {
  const items = Array.from({ length: 8 }, () => ({ ...emptyLine, price: '0.05', rate: '18' }));
  const tax = totals(items, false);
  assert.equal(tax.cgst, 4);
  assert.equal(tax.sgst, 4);
  assert.equal(tax.total, totals(items, true).total);
  assert.throws(() => totals([{ ...emptyLine, quantity: '1e2' }], false));
});
test('PhotoFit writes a single 300 ppi density header without accumulating extra metadata', async () => {
  for (const [type, head] of [
    ['image/jpeg', [255, 216, 255, 219]],
    ['image/png', [137, 80, 78, 71]]
  ]) {
    const input = new Blob([new Uint8Array([...head, ...Array(29).fill(0)])], { type });
    const once = await printDensity(input);
    const twice = await printDensity(once);
    assert.deepEqual(await once.arrayBuffer(), await twice.arrayBuffer());
    const view = new DataView(await once.arrayBuffer());
    if (type === 'image/jpeg') assert.equal(view.getUint16(14), 300);
    else assert.equal(view.getUint32(41), 11811);
  }
});

test('Invoice drafts round-trip incomplete entries and reject invalid or oversized backups', async () => {
  const { readInvoice, maxItems } = await import('../src/features/studio/invoice-draft.ts');
  const party = { name: 'Example', address: '', gstin: '' };
  const data = {
    version: 1,
    seller: party,
    client: party,
    number: 'INV-9',
    date: '2027-01-01',
    due: '',
    place: '',
    inter: false,
    items: Array.from({ length: maxItems }, () => ({ ...emptyLine }))
  };
  assert.deepEqual(readInvoice(JSON.stringify(data)), data);
  for (const bad of [
    { version: 2 },
    { due: '2027-02-29' },
    { items: [] },
    { items: [...data.items, emptyLine] },
    { items: [{ ...emptyLine, price: 'junk' }] },
    { seller: null }
  ]) {
    assert.throws(() => readInvoice(JSON.stringify({ ...data, ...bad })), /InvoiceCraft/);
  }
  assert.throws(() => readInvoice(' '.repeat(100001)), /100 KB/);
});

test('A maximum-size invoice retains exact totals and balanced tax across pages', () => {
  const items = Array.from({ length: 40 }, () => ({
    ...emptyLine,
    price: '99999999.99',
    quantity: '9999',
    rate: '100'
  }));
  const result = totals(items, false);
  assert.equal(BigInt(result.total), 40n * 9999999999n * 9999n * 2n);
  assert.equal(result.cgst, result.sgst);
  assert.equal(result.base, result.cgst + result.sgst);
});
