import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unzipSync, strFromU8 } from 'fflate';
import { evaluate, types, visible, issue } from '#shared/forms';
import { workbook } from '../src/features/eventforge/excel.ts';

const question = (kind, extra = {}) => ({
  kind,
  label: kind,
  id: randomUUID(),
  options: ['First', 'Second'],
  required: true,
  page: 1,
  correct: '',
  ...extra
});
test('Each question type validates a real value and rejects a missing required field', () => {
  const samples = {
    text: 'Hello',
    paragraph: 'Two\nlines',
    name: 'Asha',
    email: 'a@example.org',
    tel: '+91 9876543210',
    url: 'https://example.org',
    number: '1.5',
    integer: '-1',
    date: '2024-02-29',
    time: '23:59',
    month: '2026-03',
    datetime: '2026-12-01T10:30',
    radio: 'First',
    select: 'Second',
    multi: ['First', 'Second'],
    yesno: 'No',
    rating: '5',
    scale: '10',
    nps: '0',
    consent: 'Agreed',
    color: '#162b45',
    file: 'data:application/pdf;base64,JVBERi0xLjQK',
    address: 'Kochi',
    percent: '0'
  };
  assert.deepEqual(Object.keys(samples).toSorted(), Object.keys(types).toSorted());
  for (const [kind, value] of Object.entries(samples)) {
    const q = question(kind);
    assert.equal(evaluate([q], { [q.id]: value }, false).error, undefined, kind);
    assert.ok(evaluate([q], {}, false).error);
  }
  for (const [kind, value] of Object.entries({
    date: '2025-02-29',
    time: '25:00',
    integer: '1.2',
    url: 'file:///etc',
    percent: '101',
    multi: ['First', 'First'],
    file: 'data:text/html;base64,QQ=='
  })) {
    const q = question(kind);
    assert.ok(evaluate([q], { [q.id]: value }, false).error, kind);
  }
});
test('Branches cascade and hidden values never affect scores or stored data', () => {
  const parent = question('multi'),
    child = question('yesno', {
      when: { id: parent.id, equals: 'First' },
      correct: 'Yes',
      page: 2
    }),
    grandchild = question('text', { when: { id: child.id, equals: 'Yes' }, page: 3 });
  const questions = [parent, child, grandchild];
  const answers = { [parent.id]: ['Second'], [child.id]: 'Yes', [grandchild.id]: 'private' };
  assert.deepEqual(visible(questions, answers), [parent]);
  assert.deepEqual(evaluate(questions, answers, true), {
    answers: { [parent.id]: ['Second'] },
    total: 0,
    score: 0
  });
  assert.equal(evaluate(questions, { ...answers, [parent.id]: ['First'] }, true).score, 1);
  assert.equal(issue({ questions }), '');
  assert.ok(issue({ questions: [child, parent] }));
  assert.ok(issue({ questions: [parent, grandchild] }));
  assert.ok(issue({ questions: [parent, parent] }));
});
test('Form reports address Excel columns past Z', () => {
  const sheet = strFromU8(
    unzipSync(workbook([Array.from({ length: 35 }, () => '=1+1')]))['xl/worksheets/sheet1.xml']
  );
  assert.match(sheet, /r="AI1" t="inlineStr"/);
  assert.doesNotMatch(sheet, /<f>/);
});
