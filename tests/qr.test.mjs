import assert from 'node:assert/strict';
import { test } from 'node:test';
import { payload, readLinks, website } from '../src/features/qr/payload.ts';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { graphic, defaults, contrast, patterns, corners } from '../src/features/qr/graphics.ts';

const origin = 'https://example.org';

test('links, profiles, maps and Unicode text preserve the intended destination', () => {
  assert.equal(website('example.org?a=1#here'), origin + '/?a=1#here');
  assert.equal(
    payload('Social', { network: 'GitHub', handle: '@hello' }),
    'https://github.com/hello'
  );
  assert.equal(
    payload('Social', { network: 'WhatsApp', handle: '+1 (555) 010-1111' }),
    'https://wa.me/15550101111'
  );
  assert.equal(
    payload('Location', { place: 'A & B' }),
    'https://www.google.com/maps/search/?api=1&query=A%20%26%20B'
  );
  assert.equal(payload('Text', { text: '  🌍 മലയാളം  ' }), '  🌍 മലയാളം  ');
  assert.throws(() => payload('Text', { text: ' ' }));
});

test('phone, SMS, mail and vCard use the selected fields and escape delimiters', () => {
  const fields = {
    phone: '+1 555 010 1111',
    email: 'test@example.org',
    subject: 'A & B',
    body: 'Hi? #1',
    first: 'Sam',
    last: 'One;Two',
    company: 'X,Y'
  };
  assert.equal(payload('Phone', fields), 'tel:+15550101111');
  assert.equal(payload('SMS', fields), 'sms:+15550101111?body=Hi%3F%20%231');
  assert.equal(
    payload('Email', fields),
    'mailto:test@example.org?subject=A%20%26%20B&body=Hi%3F%20%231'
  );
  assert.equal(
    payload('Contact', fields),
    [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:One\\;Two;Sam;;;',
      'FN:Sam One\\;Two',
      'ORG:X\\,Y',
      'TEL;TYPE=CELL:+15550101111',
      'EMAIL:test@example.org',
      'END:VCARD',
      ''
    ].join('\r\n')
  );
  assert.throws(() => payload('Contact', {}));
  assert.throws(() => payload('Phone', { phone: 'hello' }));
  assert.throws(() => payload('Email', { email: 'hello' }));
});

test('open networks omit previously entered credentials', () => {
  const fields = { ssid: 'A;B', password: 'secret:123', hidden: 'true' };
  assert.equal(payload('Wi-Fi', fields), 'WIFI:T:WPA;S:A\\;B;P:secret\\:123;H:true;;');
  assert.equal(
    payload('Wi-Fi', { ...fields, security: 'nopass' }),
    'WIFI:T:nopass;S:A\\;B;H:true;;'
  );
});

test('multi-link fragments preserve international labels and reject unsafe scanned links', () => {
  const links = [
    { label: '中文', url: origin + '/one' },
    { label: 'Portfolio', url: origin + '/two' }
  ];
  const url = new URL(payload('Multi-link', {}, links, origin));
  assert.equal(url.pathname, '/qr/links');
  assert.equal(url.search, '');
  assert.deepEqual(readLinks(url.hash), links);
  assert.throws(() => readLinks('#bad-data'));
  assert.throws(() => payload('Multi-link', {}, [links[0]], origin));
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,evil',
    'https://name@fake.example',
    '//example.org',
    'ftp://example.org'
  ]) {
    assert.throws(() => website(url));
    assert.throws(() => readLinks('#' + btoa(JSON.stringify([{ label: '', url }, links[1]]))));
  }
});

test('artwork excludes raw text, supports colour checks and rejects oversized and unsafe inputs', () => {
  const code = graphic('<hello>', defaults);
  assert.ok(!code.svg.includes('<hello>'));
  assert.equal(atob(code.src.split(',')[1]), code.svg);
  assert.ok(contrast(defaults) > 4.5);
  assert.ok(contrast({ ...defaults, ink: '#AAAAAA' }) < 4.5);
  assert.throws(() => graphic('a'.repeat(2700), defaults), /Too much data/);
  assert.throws(() => graphic('abc', { ...defaults, logo: 'https://example.org/logo.svg' }));
  assert.throws(() => graphic('abc', { ...defaults, ink: 'red" stroke="gold' }));
});

test('all pattern and finder combinations can be decoded with a centre logo', async () => {
  const value = 'https://www.shefin.dev/';
  const png = await sharp({ create: { width: 48, height: 48, channels: 3, background: '#14553d' } })
    .png()
    .toBuffer();
  const logo = 'data:image/png;base64,' + png.toString('base64');
  for (const pattern of patterns) {
    for (const corner of corners) {
      const { svg } = graphic(value, { ...defaults, pattern, corner, logo });
      const pixels = await sharp(Buffer.from(svg)).resize(512, 512).ensureAlpha().raw().toBuffer();
      const center = (256 * 512 + 256) * 4;
      assert.deepEqual([...pixels.subarray(center, center + 3)], [20, 85, 61]);
      const result = jsQR(new Uint8ClampedArray(pixels), 512, 512);
      assert.equal(result?.data, value, pattern + ' ' + corner);
    }
  }
});
