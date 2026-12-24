import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  initial,
  framing,
  dimensions,
  rotate,
  selection,
  valid,
  fresh,
  change,
  step,
  compress,
  defaultOutput,
  validLimit,
  outputName
} from '../src/features/image-studio/model.ts';
import { adjust } from '../src/features/image-studio/render.ts';

const wide = { width: 1000, height: 500 };
const square = { width: 100, height: 100 };
test('Image Studio preserves aspect ratios, selections and orientation', () => {
  const crop = selection({ x: 0.75, y: 1 }, { x: 0.5, y: 0 });
  assert.deepEqual(crop, { x: 0.5, y: 0, width: 0.25, height: 1 });
  const edit = { ...initial, crop, flipY: true, x: 12, y: 23 };
  assert.deepEqual(dimensions(wide, edit), { width: 250, height: 500 });
  assert.deepEqual(dimensions(wide, rotate(edit, -1)), { width: 500, height: 250 });
  const manual = { ...edit, size: wide };
  const right = rotate(manual, 1);
  assert.deepEqual(right.size, { width: 500, height: 1000 });
  assert.equal(right.x, 77);
  assert.equal(right.flipX, true);
  assert.deepEqual(rotate(right, -1), manual);
  assert.deepEqual(framing(wide, square, initial), { x: -50, y: 0, width: 200, height: 100 });
  assert.deepEqual(framing(wide, square, { ...initial, mode: 'fit' }), {
    x: 0,
    y: 25,
    width: 100,
    height: 50
  });
  assert.deepEqual(framing(wide, square, { ...initial, mode: 'stretch' }), {
    x: 0,
    y: 0,
    ...square
  });
});
test('Automatic sizing keeps large files in bounds and rejects invalid dimensions', () => {
  for (const size of [
    { width: 32000, height: 1 },
    { width: 6000, height: 8000 },
    { width: 8192, height: 2048 }
  ]) {
    assert.equal(valid(size), false);
    assert.ok(valid(dimensions(size, initial)));
  }
  for (const width of [NaN, Infinity, 1.5, -10, 0])
    assert.equal(valid({ width, height: 50 }), false);
});
test('Undo groups slider gestures, limits history, and clears redo on a new edit', () => {
  const h = change(change(fresh(), { ...initial, x: 20 }), { ...initial, x: 40 }, true);
  const back = step(h, false);
  assert.deepEqual(back.edit, initial);
  assert.deepEqual(step(back, true), h);
  let next = change(back, { ...initial, text: 'Changed' });
  assert.equal(next.future.length, 0);
  for (let n = 0; n < 45; n++) next = change(next, { ...initial, x: n });
  assert.equal(next.past.length, 40);
});
test('Pixel adjustments preserve transparency and feather only matching colors', () => {
  const pixels = new Uint8ClampedArray([
    255, 255, 255, 255, 235, 235, 235, 200, 0, 60, 90, 255, 9, 9, 9, 0
  ]);
  adjust(pixels, { ...initial, cutout: true, tolerance: 10, softness: 20, saturation: 0 });
  assert.equal(pixels[3], 0);
  assert.equal(pixels[7], 100);
  assert.equal(pixels[11], 255);
  assert.equal(pixels[8], pixels[10]);
  assert.equal(pixels[15], 0);
});
const encode = async (q) => new Blob([new Uint8Array(Math.ceil(10000 * q) + 1024)]);
test('Bounded compression respects quality, fails explicitly, and skips lossless PNG', async () => {
  for (const format of ['jpeg', 'webp']) {
    const opts = { ...defaultOutput, format, limit: '5' };
    const blob = await compress(opts, encode);
    assert.ok(blob.size <= 5120 && blob.size > 5000);
    assert.equal((await compress({ ...opts, quality: 10 }, encode)).size, 2024);
    await assert.rejects(compress({ ...opts, limit: '1' }, encode), /too small/);
    for (const limit of ['-1', '0', '1.2', 'abc'])
      assert.equal(validLimit({ ...opts, limit }), false);
  }
  assert.equal(
    (await compress({ ...defaultOutput, format: 'png', limit: '1' }, encode)).size,
    10024
  );
});
test('Export names avoid paths and collisions even after converting formats', () => {
  const names = new Set();
  assert.equal(outputName('Photo.png', 'jpeg', names), 'Photo-edited.jpg');
  assert.equal(outputName('photo.jpg', 'jpeg', names), 'photo-edited-2.jpg');
  assert.doesNotMatch(outputName('../file.png', 'webp'), /[/\\]|\.\./);
});

test('Percentage batch sizing uses individual crops and preserves exact boundary sizes', () => {
  const half = { ...initial, percent: 50 };
  assert.deepEqual(dimensions(wide, half), { width: 500, height: 250 });
  assert.deepEqual(dimensions(square, half), { width: 50, height: 50 });
  assert.deepEqual(dimensions(wide, { ...half, crop: { x: 0, y: 0, width: 0.5, height: 1 } }), {
    width: 250,
    height: 250
  });
  const max = { width: 4000, height: 4000 };
  assert.deepEqual(dimensions(max, initial), max);
  const locked = { ...initial, ratio: 2 };
  assert.equal(rotate(locked, 1).ratio, 0.5);
  assert.equal(step(change({ ...fresh(), edit: locked }, rotate(locked, 1)), false).edit.ratio, 2);
});
test('Batch names avoid orphaned surrogate pairs and incorrect quality values', async () => {
  const name = outputName('a'.repeat(95) + '𐐀.png', 'png');
  assert.equal(name, name.toWellFormed());
  await assert.rejects(compress({ ...defaultOutput, quality: 0 }, encode), /quality/);
});
