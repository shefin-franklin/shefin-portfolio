import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecast, readCourses } from '../src/features/studio/attendance-model.ts';
import { hex, ratio, suggest } from '../src/features/studio/color.ts';

const check = (attended, held, target = 75) => forecast({ attended, held, target });
test('Attendance boundaries use integer counts and handle perfect targets', () => {
  assert.match(check(0, 0), /No classes/);
  assert.match(check(6, 8), /stay on target/);
  assert.match(check(6, 9), /next 3 classes/);
  assert.match(check(8, 9), /miss 1 class /);
  assert.match(check(9, 10, 100), /no longer/);
  assert.match(check(10, 10, 100), /Attend the next/);
});
test('Attendance backups reject impossible and duplicate records', () => {
  const c = { name: 'History', held: 4, attended: 3, target: 75 };
  assert.deepEqual(readCourses([c]), [c]);
  for (const bad of [
    [c, { ...c, name: ' history ' }],
    [{ ...c, attended: 5 }],
    [{ ...c, target: 0 }],
    [{ ...c, held: 4.5 }],
    null
  ])
    assert.throws(() => readCourses(bad));
});
test('Contrast uses sRGB luminance and never rounds up a failing score', () => {
  assert.equal(hex('abc'), '#AABBCC');
  assert.equal(hex('#112233FF'), null);
  assert.equal(ratio('#FFFFFF', '#000000'), 21);
  assert.equal(ratio('#112233', '#112233'), 1);
  const value = ratio('#777777', '#FFFFFF');
  assert.ok(value > 4.47 && value < 4.5);
  assert.equal(suggest('#777777', '#FFFFFF', 4.5), '#767676');
  assert.equal(suggest('#FFFFFF', '#777777', 7), null);
});
test('Every suggested color meets its requested threshold', () => {
  for (let i = 0; i <= 255; i += 5) {
    const bg = '#' + i.toString(16).padStart(2, '0').repeat(3);
    for (const target of [4.5, 7]) {
      const result = suggest('#0A735C', bg, target);
      if (result) assert.ok(ratio(result, bg) >= target);
      else assert.ok(Math.max(ratio('#000000', bg), ratio('#FFFFFF', bg)) < target);
    }
  }
});
