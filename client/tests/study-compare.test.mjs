import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareLines, report } from '../src/features/studio/comparison.ts';
import { importDeck, practiceOrder } from '../src/features/studio/deck.ts';

test('Reports keep original and revised numbering for repeated lines', () => {
  const result = compareLines('one\nrepeat\nold\nrepeat', 'one\r\nrepeat\r\nnew\r\nrepeat');
  assert.deepEqual(
    result.map((r) => r.kind),
    ['same', 'same', 'removed', 'added', 'same']
  );
  assert.equal(result[2].left, 3);
  assert.equal(result[3].right, 3);
  assert.match(report(result), /- old\n.*\+ new/);
});
test('Both versions can be reconstructed after insertions, deletions, moves or trailing newlines', () => {
  for (const a of ['', 'hello', 'first\nnext\nlast', 'a\nb\na', 'a\n\nb\n']) {
    for (const b of ['', 'last\nfirst\nnext', 'b\na', 'a\n']) {
      const rows = compareLines(a, b);
      assert.equal(
        rows
          .filter((r) => r.left)
          .map((r) => r.text)
          .join('\n'),
        a
      );
      assert.equal(
        rows
          .filter((r) => r.right)
          .map((r) => r.text)
          .join('\n'),
        b
      );
    }
  }
});
test('Comparison options and safety bounds', () => {
  assert.equal(compareLines('HELLO  World', 'hello world', true, true)[0].kind, 'same');
  assert.equal(compareLines('HELLO  World', 'hello world', true).length, 2);
  assert.throws(() => compareLines('\n'.repeat(2000), ''), /2,000/);
});
test('Study cards support multiline CSV and JSON backup round trips', () => {
  const cards = importDeck('Answer,Question\n"1, 2","List\ntwo"\nYes,Ready?', false);
  assert.deepEqual(cards[0], { answer: '1, 2', question: 'List\ntwo' });
  assert.deepEqual(importDeck(JSON.stringify(cards), true), cards);
  assert.deepEqual(practiceOrder(cards, false), cards);
  assert.deepEqual(new Set(practiceOrder(cards, true)), new Set(cards));
});
test('Invalid decks are rejected before replacing active cards', () => {
  assert.throws(() => importDeck('question,answer\nA,b\n a ,c', false), /Duplicate/);
  for (const text of ['[]', '{}', '[{"question":"test","answer":" "}]', 'invalid'])
    assert.throws(() => importDeck(text, true));
  assert.throws(() => importDeck('front,back\nhello,world', false));
});
