import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settle, validateLedger } from '../src/features/studio/ledger.ts';
import { defaults, readCsv, transform, exportData } from '../src/features/studio/csv-data.ts';
import { money } from '../src/features/studio/billing.ts';

test('High-value invoice display keeps every paise', () => {
  assert.equal(money(7900000000000001).replaceAll(',', ''), '₹79000000000000.01');
  assert.equal(money(0), '₹0.00');
  assert.equal(money(-5), '-₹0.05');
});
const people = ['A', 'B', 'C'];
const expense = { label: 'Dinner', amount: '100', payer: 2, weights: [1, 1, 1] };
test('Shares allocate each paise once and exclude non-participants', () => {
  const result = settle({
    people,
    expenses: [expense, { ...expense, amount: '0.02', weights: [0, 1, 2] }]
  });
  assert.deepEqual(
    result.balances.map((b) => b.share),
    [3334, 3334, 3334]
  );
  assert.deepEqual(result.transfers, [
    { from: 'A', to: 'C', amount: 3334 },
    { from: 'B', to: 'C', amount: 3334 }
  ]);
});
test('Invalid ledger backups cannot enter calculations', () => {
  for (const patch of [
    { amount: '3.141' },
    { amount: '0' },
    { weights: [1, 1] },
    { weights: [0, 0, 0] },
    { payer: 3 },
    { weights: [-1, 1, 1] }
  ])
    assert.throws(() => validateLedger({ people, expenses: [{ ...expense, ...patch }] }));
  assert.throws(() => validateLedger({ people: ['Ann', ' ANN '], expenses: [] }));
});
test('CSV transformation preserves original rows, quotes, significant spaces and leading zeros', () => {
  const { columns, rows } = readCsv('id;name;price\r\n001;"a; b";9.5\r\n002; c;1.05\r\n002;c;1.05');
  const result = transform(rows, { ...defaults, trim: true, unique: true, sort: 2 });
  assert.equal(result.duplicates, 1);
  assert.equal(rows[1][1], ' c');
  assert.deepEqual(JSON.parse(exportData(columns, result.filtered, true)), [
    { id: '002', name: 'c', price: '1.05' },
    { id: '001', name: 'a; b', price: '9.5' }
  ]);
});
test('Quoted newlines and row counts survive export while formulas become text', () => {
  const { columns, rows } = readCsv('id,note\n1,"a\nb"\n2, =SUM(A2)\n3,@link');
  const saved = readCsv(exportData(columns, rows, false));
  assert.deepEqual(saved.rows, [
    ['1', 'a\nb'],
    ['2', "' =SUM(A2)"],
    ['3', "'@link"]
  ]);
  assert.equal(transform(rows, { ...defaults, search: 'LINK' }).filtered.length, 1);
});
test('Reject malformed and over-limit sheets without returning partial data', () => {
  for (const text of [
    'x,x\na,b',
    'x,\na,b',
    'a,b\n1,2\n3,4,5',
    'a,b\n"1,2',
    'a,b\n' + 'a,b\n'.repeat(10001)
  ])
    assert.throws(() => readCsv(text));
});

import { readJsonTable } from '../src/features/studio/csv-data.ts';

test('CSV Studio reads retired app backups and preserves multi-line cells', () => {
  const cards = readJsonTable(
    JSON.stringify([
      { question: 'What?', answer: 'a\nb' },
      { answer: '=9', question: 'Next?' }
    ])
  );
  assert.deepEqual(cards.rows, [
    ['What?', 'a\nb'],
    ['Next?', '=9']
  ]);
  assert.match(exportData(cards.columns, cards.rows, false), /'=9/);
  assert.deepEqual(readJsonTable(exportData(cards.columns, cards.rows, true)), cards);
  assert.deepEqual(readJsonTable('[{"name":"English","held":12,"attended":0,"target":80}]').rows, [
    ['English', '12', '0', '80']
  ]);
});
test('JSON import rejects nested, inconsistent, unsafe and oversized tables', () => {
  for (const bad of [
    'null',
    '[null]',
    '[{}]',
    '[]',
    '[{"x":{}}]',
    '[{"a":1},{"b":2}]',
    '[{"x":9007199254740993}]',
    JSON.stringify(Array.from({ length: 10001 }, () => ({ a: 1 })))
  ])
    assert.throws(() => readJsonTable(bad));
});
