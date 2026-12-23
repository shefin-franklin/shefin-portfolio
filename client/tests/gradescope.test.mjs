import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  average,
  cumulative,
  course,
  emptyTerm,
  plan,
  semester,
  suggestions,
  value,
  scales
} from '../src/features/gradescope/grades.ts';
import { starter, templates, departments } from '../src/features/gradescope/templates.ts';

const row = (credits, grade = '', points = '') => ({
  ...course('Subject', String(credits)),
  grade,
  points
});
const result = (...courses) => semester({ ...emptyTerm(), courses }, 'standard');

test('semester totals distinguish pending, excluded, failed and zero-credit courses', () => {
  assert.equal(average(result()), null);
  assert.equal(average(result(row(1, 'F'))), 0);
  const t = result(row(3, 'A'), row(1, 'S'), row(2, 'F'), row(5), row(2, 'exclude'), row(0, 'S'));
  assert.deepEqual(t, { credits: 6, weighted: 35.5, failed: 2, pending: 5, invalid: false });
  assert.equal(average(t), 35.5 / 6);
  assert.equal(average(result(row(3, 'points', '8.75'))), 8.75);
});

test('CGPA combines different term sizes, skips unused terms and never counts quick and detailed twice', () => {
  const t = semester(
    { quick: true, credits: '20', sgpa: '8.2', courses: [row(3, 'S')] },
    'standard'
  );
  const all = cumulative([result(), t, result(row(2, 'A+'), row(1, 'B+'))]);
  assert.equal(average(all), 190 / 23);
  assert.equal(all.credits, 23);
  assert.equal(average(semester({ ...emptyTerm(), quick: true, sgpa: '8' }, 'standard')), null);
  assert.equal(
    semester({ ...emptyTerm(), quick: true, sgpa: '8', credits: '0' }, 'standard').invalid,
    true
  );
});

test('invalid inputs suppress results and projections', () => {
  for (const text of ['', 'NaN', 'Infinity', '-1', '10.01', ' 9', '3e1', '1.234'])
    assert.equal(value(text), null);
  for (const bad of [row(-1, 'S'), row(101, 'A'), row(3, 'unknown'), row(1, 'points', '11')]) {
    const t = result(row(1, 'A'), bad);
    assert.equal(average(t), null);
    assert.equal(plan(t, 8, 20), null);
  }
});

test('targets include future credits once, handle limits and round required points upward', () => {
  const base = result(row(1, 'B+'), row(1));
  assert.deepEqual(plan(base, 9), { remaining: 1, maximum: 9, possible: true, required: 10 });
  assert.equal(plan(base, 9.01).possible, false);
  assert.equal(plan(base, 8.25, 2).required, 8.34);
  assert.equal(plan(base, 3).required, 0);
  assert.equal(plan(result(row(1, 'A')), 9), null);
});

test('a suggested mix meets every feasible target on both scales and leaves recorded grades alone', () => {
  const rows = [row(3), row(4), row(1, 'S'), row(0), row(1.5), row(2, 'exclude')];
  for (const scale of Object.keys(scales)) {
    const stats = semester({ ...emptyTerm(), courses: rows }, scale);
    for (let n = 0; n <= 1000; n++) {
      const target = n / 100;
      const goal = plan(stats, target);
      const mix = suggestions(rows, scale, goal.required);
      assert.deepEqual(
        mix.map((x) => x.index),
        [0, 1, 4]
      );
      const weighted = mix.reduce((sum, x) => sum + x.points * x.credits, stats.weighted);
      assert.ok(weighted / (stats.credits + stats.pending) + 1e-9 >= target);
    }
  }
});

test('all departments and semesters have editable starters without assumed grades', () => {
  for (const branch of [...departments, 'Custom department'])
    for (const template of templates)
      for (let i = 0; i < 8; i++) {
        const courses = starter(template, branch, i);
        assert.ok(courses.length);
        assert.equal(result(...courses).credits, 0);
        assert.ok(result(...courses).pending > 0);
      }
});
