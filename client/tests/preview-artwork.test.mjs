import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { artwork } from '../src/features/bio/preview-artwork.ts';

test('share previews reuse only matching Cloudinary images and retry failed downloads', async (t) => {
  const id = 'a'.repeat(64);
  const url =
    'https://res.cloudinary.com/demo/image/authenticated/s--' +
    'b'.repeat(32) +
    '--/v123/portfolio/' +
    id +
    '/photo/' +
    id +
    '.webp';
  const webp = await sharp({ create: { width: 24, height: 24, channels: 3, background: 'red' } })
    .webp()
    .toBuffer();
  let offline = true;
  const requests = t.mock.method(globalThis, 'fetch', async (src, opts) => {
    assert.equal(opts.redirect, 'error');
    assert.equal(src, url);
    if (offline) throw Error('offline');
    return new Response(webp, { headers: { 'content-type': 'image/webp' } });
  });
  assert.equal(await artwork('https://example.org/image.webp', 20, 20), undefined);
  assert.match(
    await artwork('data:image/webp;base64,' + webp.toString('base64'), 20, 20),
    /^url\(data:image\/png/
  );
  assert.equal(requests.mock.callCount(), 0);
  assert.equal(await artwork(url, 20, 20), undefined);
  offline = false;
  const [first, second] = await Promise.all([artwork(url, 20, 20), artwork(url, 20, 20)]);
  assert.match(first, /^url\(data:image\/png/);
  assert.equal(second, first);
  assert.equal(await artwork(url, 20, 20), first);
  assert.equal(requests.mock.callCount(), 2);
  assert.notEqual(await artwork(url, 12, 12), first);
  assert.equal(requests.mock.callCount(), 3);
});
