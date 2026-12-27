import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lab, utilityIds, isUtility } from '../src/features/lab/registry.ts';
import { labProjects } from '../../server/src/shared/lab-projects.ts';
const run = (id, ...values) => lab[id].run(values.map(String));
test('Every project links to a distinct collection of 13 tools', () => {
  assert.equal(utilityIds.length, 104);
  assert.equal(new Set(Object.values(lab).map((t) => t.title)).size, 104);
  assert.equal(isUtility('constructor'), false);
  const groups = labProjects.map((p) => new URL(p.demo).searchParams.get('group'));
  assert.equal(new Set(groups).size, 8);
  for (const group of groups)
    assert.equal(Object.values(lab).filter((t) => t.group === group).length, 13);
});
for (const id of utilityIds)
  test(id + ' runs locally and validates required inputs', () => {
    const t = lab[id],
      sample = t.fields.map((f) => f.example);
    const output = t.run(sample);
    assert.ok(output.trim());
    assert.doesNotMatch(output, /NaN|Infinity|undefined/);
    t.fields.forEach((f, i) => {
      assert.throws(() => t.run(sample.with(i, '')));
      if (!f.text) assert.throws(() => t.run(sample.with(i, 'invalid')));
    });
  });
test('Known results and numeric boundaries', () => {
  assert.match(run('loan-payment', 1200, 0, 12), /Monthly payment  ·  100\nTotal interest  ·  0/);
  assert.match(run('triangle', 3, 4, 5), /Area  ·  6\n/);
  assert.throws(() => run('triangle', 2, 3, 6));
  assert.match(run('matrix-inverse', 1, 2, 2, 4), /Singular/);
  assert.match(run('combinations', 12, 3), /220\n/);
  assert.throws(() => run('number-summary', '1, ,3'));
  assert.match(run('temperature', -40, 'Celsius'), /Fahrenheit  ·  -40/);
  assert.throws(() => run('temperature', -1, 'Kelvin'));
  assert.match(run('css-units', 24, 16), /rem  ·  1.5/);
  assert.throws(() => run('css-units', 24, 0));
  assert.match(run('workdays', '2024-02-29', '2024-03-03'), /Weekdays  ·  2\nWeekend days  ·  2/);
  assert.throws(() => run('date-distance', '2025-02-29', '2025-03-01'));
});
test('Text codecs preserve Unicode and JSON pointers require own properties', () => {
  const s = 'മലയാളം 🍀';
  assert.equal(run('base64-text', run('base64-text', s, 'Encode'), 'Decode'), s);
  assert.equal(run('json-path', '{"a/b":[42]}', '/a~1b/0'), '42');
  assert.throws(() => run('json-path', '{}', '/constructor'));
  assert.match(run('number-base', 'FF', 16), /Decimal  ·  255/);
});
