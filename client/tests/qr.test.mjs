import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  onlineContent,
  serializeOnline,
  maxOnlineBytes,
  readContent,
  payload,
  readLinks,
  readText,
  protectLinks,
  unlockLinks,
  website
} from '#shared/qr-payload';
import { seal, unseal, splitToken, credentialsFor } from '#shared/qr-secure';
import { mergeStatus } from '../src/features/qr/issued-status.ts';
import { excludeQrLinks, redactQrSpan } from '../src/lib/monitoring-privacy.ts';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { graphic, defaults, contrast, patterns, corners } from '#shared/qr-graphics';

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
  const text = '  🌍 മലയാളം  \n<script>alert(0)</script>';
  assert.equal(payload('Text', { text }), text);
  assert.equal(readText('#' + Buffer.from(text).toString('base64url')), text);
  assert.throws(() => readText('#invalid'));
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

test('late status reads cannot restore scans or undo a pause, resume or revocation', () => {
  const original = { id: 'a', remaining: 4, paused: false };
  const paused = mergeStatus([original], { ...original, paused: true });
  const scanned = mergeStatus(paused, { ...original, remaining: 2 }, original);
  assert.deepEqual(scanned, [{ ...original, paused: true, remaining: 2 }]);
  const resumed = mergeStatus(scanned, original);
  assert.deepEqual(resumed, [{ ...original, remaining: 2 }]);
  assert.equal(mergeStatus(resumed, paused[0], paused[0]), resumed);
  const revoked = mergeStatus(resumed, { ...original, remaining: 0 });
  assert.equal(mergeStatus(revoked, original), revoked);
  const unlimited = [{ ...original, remaining: null }];
  assert.equal(mergeStatus(unlimited, unlimited[0]), unlimited);
  assert.equal(mergeStatus(unlimited, { ...original, remaining: 0 })[0].remaining, 0);
});

test('studio and API preserve message spacing and enforce the same UTF-8 size boundary', () => {
  const body = '  hello\nworld!  ';
  assert.equal(
    payload('SMS', { phone: '+12025550123', body }),
    'sms:+12025550123?body=' + encodeURIComponent(body)
  );
  const overhead = Buffer.byteLength(serializeOnline('Text', { text: 'a' }, [])) - 1;
  const exact = '🌎' + 'x'.repeat(maxOnlineBytes - overhead - 4);
  assert.equal(readContent(serializeOnline('Text', { text: exact }, [])).value, exact);
  assert.throws(() => serializeOnline('Text', { text: exact + 'a' }, []), /Shorten/);
  assert.throws(() => serializeOnline('Text', { text: '🌎'.repeat(3100) }, []), /Shorten/);
});

test('open networks omit previously entered credentials', () => {
  const fields = { ssid: 'A;B', password: 'secret:123', hidden: 'true' };
  assert.equal(payload('Wi-Fi', fields), 'WIFI:T:WPA;S:A\\;B;P:secret\\:123;H:true;;');
  assert.equal(
    payload('Wi-Fi', { ...fields, security: 'nopass' }),
    'WIFI:T:nopass;S:A\\;B;H:true;;'
  );
});

test('multi-link paths preserve international labels and reject unsafe scanned links', () => {
  const links = [
    { label: '中文', url: origin + '/one' },
    { label: 'Portfolio', url: origin + '/two' }
  ];
  const token = payload('Multi-link', {}, links);
  assert.deepEqual(readLinks(token), links);
  assert.deepEqual(readLinks('#' + token.slice(3)), links);
  assert.throws(() => readLinks('v1-' + 'a'.repeat(5000)));
  assert.throws(() =>
    payload('Multi-link', {}, [links[0], { label: '', url: 'http://example.org' }])
  );
  assert.throws(() => payload('Multi-link', {}, [links[0], { label: 'fake\u202E', url: origin }]));
  assert.throws(() => readLinks('#bad-data'));
  assert.throws(() => payload('Multi-link', {}, [links[0]]));
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,evil',
    'https://name@fake.example',
    '//example.org',
    'ftp://example.org'
  ]) {
    assert.throws(() => website(url));
    const bytes = Buffer.from(JSON.stringify([{ label: '', url }, links[1]])).toString('base64url');
    assert.throws(() => readLinks('#' + bytes));
    assert.throws(() => readLinks('v1-' + bytes));
  }
});

test('protected lists require the password, reject edits and never fall back to a public URL', async () => {
  const links = [
    { label: '🌍', url: origin + '/launch' },
    { label: 'Docs', url: origin + '/help' }
  ];
  const password = 'test-only-password';
  assert.throws(() => payload('Multi-link', { protect: 'true' }, links));
  await assert.rejects(protectLinks(links, 'short', origin));
  const url = new URL(await protectLinks(links, password, origin));
  assert.equal(url.hash, '');
  assert.equal(url.search, '');
  assert.match(url.pathname, /^\/qr\/links\/p1-[\w-]+$/);
  const token = url.pathname.split('/').at(-1);
  assert.throws(() => readLinks(token));
  assert.deepEqual(await unlockLinks(token, password), links);
  await assert.rejects(unlockLinks(token, 'wrong'));
  const edited = token.slice(0, 47) + (token[47] === 'B' ? 'C' : 'B') + token.slice(48);
  await assert.rejects(unlockLinks(edited, password));
  assert.notEqual(await protectLinks(links, password, origin), url.href);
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

test('online codes rebuild only the selected action from validated fields', () => {
  const destinations = [
    { label: 'One', url: origin + '/one' },
    { label: 'Two', url: origin + '/two' }
  ];
  for (const [kind, fields] of Object.entries({
    Text: { text: 'Hi 🌍 #1' },
    Link: { url: origin },
    'Multi-link': {},
    Phone: { phone: '+15550101111' },
    Contact: { first: 'Sam', url: origin },
    SMS: { phone: '+15550101111', body: 'Hi' },
    Email: { email: 'hello@example.org' },
    'Wi-Fi': { ssid: 'Guest', security: 'nopass' },
    Social: { network: 'GitHub', handle: 'hello' },
    Location: { place: 'Kerala' }
  })) {
    const content = onlineContent(kind, { ...fields, password: 'stale password' }, destinations);
    assert.deepEqual(content.fields, fields);
    assert.deepEqual(content.links, kind === 'Multi-link' ? destinations : []);
    assert.deepEqual(
      readContent(JSON.stringify({ ...content, value: 'javascript:alert(1)' })),
      content
    );
  }
  for (const url of [
    'http://example.org',
    'javascript:alert(1)',
    'https://example.org@attacker.test'
  ]) {
    assert.throws(() => readContent(JSON.stringify({ kind: 'Link', fields: { url } })));
    assert.throws(() => onlineContent('Contact', { first: 'Sam', url }, []));
  }
  assert.throws(() => readContent('{"kind":"constructor","fields":{}}'));
  assert.throws(() => onlineContent('Social', { network: 'constructor', handle: 'test' }, []));
});

test('online scan tokens are fragment-free and protect messages against tampering', async () => {
  const id = 'a'.repeat(32);
  const message = 'Hello 🌍 #1';
  assert.equal(splitToken(id + '-short'), null);
  await assert.rejects(seal(message, 'short'));
  for (const password of ['', 'sample-test-password']) {
    const { secret, proof, ciphertext } = await seal(message, password);
    const token = id + '-' + secret;
    assert.match(token, /^[a-zA-Z0-9_-]+$/);
    assert.deepEqual(splitToken(token), { id, secret });
    assert.equal(splitToken(token + '#extra'), null);
    const credentials = await credentialsFor(secret, password);
    assert.equal(credentials.proof, proof);
    assert.equal(await unseal(ciphertext, credentials.key), message);
    const edited = (ciphertext.startsWith('A') ? 'B' : 'A') + ciphertext.slice(1);
    await assert.rejects(unseal(edited, credentials.key));
    const wrong = await credentialsFor(secret, 'incorrect-password');
    assert.notEqual(wrong.proof, proof);
    await assert.rejects(unseal(ciphertext, wrong.key));
  }
});

test('monitoring omits QR credentials in requests and breadcrumbs', () => {
  const event = { request: { url: origin + '/qr' } };
  assert.equal(excludeQrLinks(event), event);
  assert.equal(excludeQrLinks({ request: { url: origin + '/qr/open/token' } }), null);
  assert.equal(excludeQrLinks({ breadcrumbs: [{ data: { from: '/qr/links/token' } }] }), null);
  assert.equal(excludeQrLinks({ message: 'Bearer qr_' + 'a'.repeat(64) }), null);
  assert.equal(excludeQrLinks({ url: '/api/qr?=demo' }), null);
  assert.equal(excludeQrLinks({ url: encodeURIComponent('/api/qr/?text=demo') }), null);
  assert.equal(excludeQrLinks({ url: '/api/qr/keys' }), null);
  assert.equal(excludeQrLinks({ url: encodeURIComponent('/api/v1/qr/codes') }), null);
  assert.equal(excludeQrLinks({ extra: encodeURIComponent('/qr/open/token') }), null);
});

test('streamed spans keep timing but redact QR URLs, credentials and linked metadata', () => {
  const clean = { trace_id: 'trace', name: '/projects', attributes: {}, start_timestamp: 2 };
  assert.equal(redactQrSpan(clean), clean);
  const span = {
    ...clean,
    name: '/qr/open/secret',
    attributes: { url: '/qr/open/secret' },
    links: [{ attributes: { private: 'sensitive' } }]
  };
  assert.deepEqual(JSON.parse(JSON.stringify(redactQrSpan(span))), {
    ...clean,
    name: '[redacted]'
  });
  assert.equal(excludeQrLinks({ url: '/qr/text#private' }), null);
  assert.equal(excludeQrLinks({ url: encodeURIComponent('/qr/text#private') }), null);
});

test('direct actions reject ambiguous recipients and malformed network details', () => {
  for (const email of [
    'sam@example.org,other@example.org',
    'sam%0a@example.org',
    'sam@example.org;other'
  ]) {
    assert.throws(() => payload('Email', { email }));
  }
  assert.throws(() =>
    payload('Email', { email: 'a@example.org', subject: 'Hi\nCc: another@example.org' })
  );
  assert.throws(() => payload('Social', { network: 'GitHub', handle: '..' }));
  assert.throws(() => payload('Social', { network: 'missing', handle: 'hello' }));
  assert.throws(() => payload('Wi-Fi', { security: 'custom', ssid: 'guest', password: 'pw' }));
  assert.equal(
    payload('Wi-Fi', { ssid: 'guest', security: 'nopass', hidden: 'false' }),
    'WIFI:T:nopass;S:guest;;'
  );
});
