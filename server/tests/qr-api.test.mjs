import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { credentials, digest } from '../dist/utils/crypto.js';
import { splitToken, unseal, credentialsFor } from '../dist/shared/qr-secure.js';
import { readContent } from '../dist/shared/qr-payload.js';

const origin = 'https://example.org';
Object.assign(process.env, {
  NODE_ENV: 'test',
  APP_ORIGIN: origin,
  JWT_SECRET: randomUUID(),
  MONGODB_URI: 'mongodb://127.0.0.1:27017/qr_rest_' + randomUUID().replaceAll('-', '')
});
const { app } = await import('../dist/app.js');
const { accounts, connect, client, db } = await import('../dist/config/database.js');

async function decode(image) {
  const { data, info } = await sharp(image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 512);
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

test('QR REST API', async (t) => {
  await connect();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port + '/api/';
  const request = async (path, status, method = 'GET', body, headers = {}) => {
    const response = await fetch(base + path, {
      method,
      headers: { ...(body && { 'content-type': 'application/json' }), ...headers },
      body: JSON.stringify(body)
    });
    assert.equal(response.status, status, method + ' ' + path + ' returned ' + response.status);
    assert.match(response.headers.get('cache-control'), /no-store/);
    return response;
  };
  await t.test('public links return an inline PNG without a key or stored record', async () => {
    const text = '  Hello + 50% & #1 = മലയാളം 🚀  ';
    for (const path of ['qr?=', 'v1/qr?text=', 'v1/qr/images?text=']) {
      const response = await request(path + encodeURIComponent(text), 200);
      assert.equal(response.headers.get('content-type'), 'image/png');
      assert.match(response.headers.get('content-disposition'), /^inline/);
      assert.match(response.headers.get('x-robots-tag'), /noindex/);
      assert.equal(await decode(Buffer.from(await response.arrayBuffer())), text);
    }
    const spaced = await request('qr?text=Hello+world', 200);
    assert.equal(await decode(Buffer.from(await spaced.arrayBuffer())), 'Hello world');
    assert.equal(await db.collection('qr_codes').countDocuments(), 0);
  });
  await t.test('shared QR links ignore attribution without changing encoded content', async () => {
    const text = 'Shop A & B + 20% #1?utm_source=inside';
    for (const path of [
      'qr?=' + encodeURIComponent(text) + '&utm_source=chatgpt.com',
      'qr?utm_medium=share&text=' + encodeURIComponent(text) + '&fbclid=abc',
      'v1/qr/images?path=v1%2Fqr%2Fimages&=' + encodeURIComponent(text) + '&gclid=123'
    ]) {
      const response = await request(path, 200);
      assert.equal(await decode(Buffer.from(await response.arrayBuffer())), text);
    }
  });
  await t.test(
    'public images reject ambiguous or oversized requests and share one IP limit',
    async () => {
      for (const query of [
        '',
        '?=',
        '?text=++',
        '?text=a&text=b',
        '?=a&text=b',
        '?text=a&logo=1',
        '?key=demo',
        '?utm_source=chatgpt.com',
        '?text=Hello&path=other',
        '?text=Hello&=Hello&utm_source=share',
        '?text=Hello&text=Hello&utm_medium=share',
        '?=' + encodeURIComponent('é'.repeat(257))
      ]) {
        assert.equal((await (await request('qr' + query, 400)).json()).code, 'INVALID_TEXT');
      }
      const boundary = await request('qr?=' + 'x'.repeat(512), 200);
      assert.equal(await decode(Buffer.from(await boundary.arrayBuffer())), 'x'.repeat(512));
      // The response includes both the site-wide quota and the smaller image quota.
      const limits = [...boundary.headers.get('ratelimit').matchAll(/r=(\d+)/g)].map((m) =>
        Number(m[1])
      );
      const remaining = Math.min(...limits);
      assert.ok(remaining > 0 && remaining < 30);
      for (let i = 0; i < remaining; i++) await request('v1/qr/images?text=', 400);
      assert.ok((await request('qr?=Hello', 429)).headers.get('retry-after'));
    }
  );
  const password = randomUUID();
  const auth = await credentials(password);
  async function member(email) {
    const owner = randomUUID();
    await accounts.insertOne({
      ...auth,
      owner,
      email,
      _id: email,
      name: 'User',
      emailVerifiedAt: new Date()
    });
    const login = await request('auth/login', 200, 'POST', { email, password }, { origin });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const headers = { origin, cookie };
    const input = {
      name: 'Integration',
      days: 30,
      member: digest('qr:' + owner),
      password,
      scope: 'manage'
    };
    const issue = async (scope = 'manage') =>
      (await request('qr/keys', 201, 'POST', { ...input, scope }, headers)).json();
    return { email, owner, headers, input, issue };
  }
  const user = await member('owner@example.org');
  const other = await member('other@example.org');
  const api = (key, path, status, method = 'GET', body, headers = {}) =>
    request('v1/qr/' + path, status, method, body, {
      ...(key && { authorization: 'Bearer ' + key }),
      ...headers
    });
  const { key, id } = await user.issue();
  const limited = await user.issue('images');
  const foreign = await other.issue();
  const image = { content: { type: 'url', url: 'example.org' }, size: 512 };
  await t.test('OpenAPI and key boundaries', async () => {
    const spec = await (await api(null, 'openapi.json', 200)).json();
    assert.ok(spec.paths['/codes/{id}'].patch);
    assert.ok(spec.paths['/images'].post.requestBody);
    assert.deepEqual(spec.paths['/images'].get.security, []);
    await request('qr/keys', 401);
    await request('qr/keys', 403, 'POST', { ...user.input, password: randomUUID() }, user.headers);
    await request(
      'qr/keys',
      409,
      'POST',
      { ...user.input, member: other.input.member },
      user.headers
    );
    const listed = await (await request('qr/keys', 200, 'GET', undefined, user.headers)).json();
    assert.equal(listed.length, 2);
    assert.deepEqual(Object.keys(listed[0]).toSorted(), [
      'created',
      'expires',
      'id',
      'name',
      'scope'
    ]);
    assert.ok(!JSON.stringify(await accounts.findOne({ email: user.email })).includes(key));
    await api(null, 'images', 401, 'POST', image, user.headers);
    await request('auth/me', 401, 'GET', undefined, { authorization: 'Bearer ' + key });
    await api(key, 'images', 403, 'POST', image, { origin: 'https://other.example.org' });
    await api(limited.key, 'codes', 403);
    await api(limited.key, 'codes', 403, 'POST', image);
    await api(key, 'images', 415, 'POST', image, { 'content-type': 'text/plain' });
    await api(key, 'images', 413, 'POST', { text: 'x'.repeat(165000) });
  });
  await t.test('direct PNG and SVG files decode and leave no records', async () => {
    const png = await api(limited.key, 'images', 200, 'POST', image);
    assert.equal(png.headers.get('content-type'), 'image/png');
    assert.equal(await decode(Buffer.from(await png.arrayBuffer())), 'https://example.org/');
    const logo = await sharp({
      create: { width: 20, height: 20, channels: 3, background: '#3871aa' }
    })
      .png()
      .toBuffer();
    const svg = await api(key, 'images', 200, 'POST', {
      size: 512,
      format: 'svg',
      content: { type: 'text', text: 'Hello QR' },
      design: {
        pattern: 'Dots',
        corner: 'Circle',
        logo: 'data:image/png;base64,' + logo.toString('base64')
      }
    });
    assert.match(svg.headers.get('content-type'), /image\/svg\+xml/);
    const markup = await svg.text();
    assert.ok(markup.includes('data:image/png;base64,'));
    assert.equal(await decode(Buffer.from(markup)), 'Hello QR');
    assert.equal(await db.collection('qr_codes').countDocuments(), 0);
  });
  await t.test('direct action types use the studio payload formats', async () => {
    const fixtures = [
      [{ type: 'phone', phone: '+12025550123' }, 'tel:+12025550123'],
      [{ type: 'sms', phone: '+12025550123', body: 'Hi' }, 'sms:+12025550123?body=Hi'],
      [{ type: 'email', email: 'test@example.org' }, 'mailto:test@example.org'],
      [{ type: 'contact', first: 'Alex' }, 'BEGIN:VCARD'],
      [
        { type: 'location', place: 'London' },
        'https://www.google.com/maps/search/?api=1&query=London'
      ],
      [{ type: 'social', network: 'GitHub', handle: 'example' }, 'https://github.com/example'],
      [
        { type: 'wifi', ssid: 'demo', security: 'nopass', hidden: true },
        'WIFI:T:nopass;S:demo;H:true;;'
      ]
    ];
    for (const [content, expected] of fixtures) {
      const file = await api(limited.key, 'images', 200, 'POST', { content, size: 512 });
      const actual = await decode(Buffer.from(await file.arrayBuffer()));
      assert.ok(actual?.startsWith(expected), content.type);
    }
  });
  await t.test('strict validation rejects unsafe and oversized input before storage', async () => {
    await api(key, 'images', 400, 'POST', { ...image, limit: 1 });
    await api(key, 'images', 400, 'POST', {
      ...image,
      design: { logo: 'https://example.org/logo.png' }
    });
    await api(key, 'codes', 422, 'POST', {
      ...image,
      design: { logo: 'data:image/png;base64,AAAA' }
    });
    await api(key, 'codes', 422, 'POST', { ...image, design: { ink: '#ffffff' } });
    await api(key, 'codes', 422, 'POST', { ...image, expires: new Date(0).toISOString() });
    await api(key, 'codes', 400, 'POST', { ...image, limit: 0 });
    await api(key, 'codes', 422, 'POST', { content: { type: 'text', text: '🌎'.repeat(3100) } });
    await api(key, 'codes', 422, 'POST', { content: { type: 'url', url: 'http://example.org' } });
    await api(key, 'images', 422, 'POST', { content: { type: 'text', text: 'x'.repeat(4000) } });
    await api(key, 'images', 400, 'POST', { content: { type: 'multi-link', links: [] } });
    assert.equal(await db.collection('qr_codes').countDocuments(), 0);
  });
  await t.test(
    'managed codes work with the browser scanner and enforce ownership and scan limits',
    async () => {
      const content = {
        type: 'multi-link',
        links: [
          { label: 'One', url: 'https://one.example.org' },
          { label: 'Two', url: 'https://two.example.org' }
        ]
      };
      const secret = randomUUID();
      const made = await api(key, 'codes', 201, 'POST', {
        content,
        size: 512,
        password: secret,
        limit: 2,
        label: 'Docs'
      });
      const record = await made.json();
      const path = 'codes/' + record.id;
      assert.equal(made.headers.get('location'), '/api/v1/qr/' + path);
      assert.equal(await decode(Buffer.from(record.image.split(',')[1], 'base64')), record.url);
      assert.ok(record.url.startsWith(origin + '/qr/open/'));
      const scan = splitToken(record.url.split('/').at(-1));
      assert.equal(scan.id, record.id);
      const stored = await db.collection('qr_codes').findOne({ _id: record.id });
      for (const raw of [secret, scan.secret, content.links[0].url])
        assert.ok(!JSON.stringify(stored).includes(raw));
      const page = await (await api(key, 'codes?page=1', 200)).json();
      assert.equal(page.items.length, 1);
      assert.equal(page.items[0].id, scan.id);
      const meta = await (await api(key, path, 200)).json();
      assert.deepEqual(page.items[0], meta);
      for (const field of ['url', 'proofHash', 'creator', 'image', 'ciphertext'])
        assert.ok(!(field in meta));
      await api(foreign.key, path, 404);
      await api(foreign.key, path, 404, 'PATCH', { paused: true });
      await api(foreign.key, path, 404, 'DELETE');
      await api(key, path, 400, 'PATCH', { remaining: 55 });
      await api(key, path, 204, 'PATCH', { paused: true, label: 'New name' });
      await request('qr/status', 423, 'POST', { id: record.id }, { origin });
      const mine = await (
        await request('qr/mine', 200, 'POST', { member: user.input.member, page: 0 }, user.headers)
      ).json();
      assert.equal(mine.items[0].label, 'New name');
      await api(key, path, 204, 'PATCH', { paused: false });
      const access = await credentialsFor(scan.secret, secret);
      const open = (status) =>
        request('qr/open', status, 'POST', { id: scan.id, proof: access.proof }, { origin });
      const { ciphertext } = await (await open(200)).json();
      assert.equal(readContent(await unseal(ciphertext, access.key)).links[0].label, 'One');
      assert.equal((await (await api(key, path, 200)).json()).remaining, 1);
      await open(200);
      await open(410);
      await api(key, path, 404);
      const another = await (await api(key, 'codes', 201, 'POST', image)).json();
      await api(key, 'codes/' + another.id, 204, 'DELETE');
      await request('qr/status', 410, 'POST', { id: another.id }, { origin });
    }
  );
  await t.test('limits apply across keys without affecting other accounts', async () => {
    const another = await other.issue('images');
    for (let i = 0; i < 30; i++) await api(foreign.key, 'images', 400, 'POST', {});
    const response = await api(another.key, 'images', 429, 'POST', image);
    assert.ok(Number(response.headers.get('retry-after')) > 0);
    await api(key, 'images', 200, 'POST', image);
  });
  await t.test('second factor is required and recovery codes are single use', async () => {
    const factor = randomUUID();
    await accounts.updateOne(
      { owner: other.owner },
      { $set: { factor: { secret: 'unavailable', last: 0, recovery: [digest(factor)] } } }
    );
    await request('qr/keys', 403, 'POST', other.input, other.headers);
    await request('qr/keys', 201, 'POST', { ...other.input, factor }, other.headers);
    await request('qr/keys', 403, 'POST', { ...other.input, factor }, other.headers);
  });
  await t.test('only five active keys per account', async () => {
    await user.issue();
    await user.issue();
    await user.issue();
    const factor = randomUUID();
    const recovery = [digest(factor)];
    await accounts.updateOne(
      { owner: user.owner },
      { $set: { factor: { secret: 'unavailable', last: 0, recovery } } }
    );
    await request('qr/keys', 409, 'POST', { ...user.input, factor }, user.headers);
    const full = await accounts.findOne({ owner: user.owner });
    assert.deepEqual(full.factor.recovery, recovery);
    await accounts.updateOne({ owner: user.owner }, { $set: { 'qrKeys.4.expires': new Date(0) } });
    await request('qr/keys', 201, 'POST', { ...user.input, factor }, user.headers);
    const replaced = await accounts.findOne({ owner: user.owner });
    assert.equal(replaced.qrKeys.length, 5);
    assert.deepEqual(replaced.factor.recovery, []);
  });
  await t.test('revocation, expiry and account changes invalidate keys', async () => {
    await request('qr/keys/' + id, 404, 'DELETE', {}, other.headers);
    await request('qr/keys/' + id, 204, 'DELETE', {}, user.headers);
    await api(key, 'codes', 401);
    await accounts.updateOne({ owner: user.owner }, { $set: { 'qrKeys.0.expires': new Date(0) } });
    await api(limited.key, 'images', 401, 'POST', image);
    await accounts.updateOne({ owner: other.owner }, { $set: { version: randomUUID() } });
    await api(foreign.key, 'codes', 401);
  });
});
