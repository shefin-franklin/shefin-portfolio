import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';

const origin = 'https://example.org';
Object.assign(process.env, {
  NODE_ENV: 'test',
  ADMIN_EMAILS: 'owner@example.org',
  JWT_SECRET: randomUUID(),
  APP_ORIGIN: origin,
  MONGODB_URI: 'mongodb://127.0.0.1:27017/qr_test_' + randomUUID().replaceAll('-', '')
});
const { app } = await import('./dist/app.js');
const { db, connect, client } = await import('./dist/config/database.js');

test('QR access checks and atomic scan limits', async (t) => {
  await connect();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  const post = (path, data) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/qr/' + path, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(data)
    });
  const proof = randomBytes(32).toString('hex');
  const ciphertext = randomBytes(90).toString('base64url');
  const initial = { proof, ciphertext, limit: 3, locked: true, expires: null };
  const create = async (changes) => {
    const res = await post('create', { ...initial, ...changes });
    assert.equal(res.status, 201);
    return res.json();
  };
  for (const changes of [
    { limit: 0 },
    { limit: 2.5 },
    { limit: 1000001 },
    { expires: 'invalid' },
    { expires: new Date(1).toISOString() },
    { id: 'chosen' }
  ]) {
    assert.equal((await post('create', { ...initial, ...changes })).status, 400);
  }
  const { id, owner } = await create({});
  assert.equal((await post('revoke', { id, owner: proof })).status, 404);
  assert.equal((await post('open', { id, proof: owner })).status, 403);
  for (let i = 0; i < 3; i++) {
    const res = await post('status', { id });
    assert.match(res.headers.get('cache-control'), /no-store/);
    assert.deepEqual(await res.json(), { locked: true, remaining: 3, expires: null });
  }
  const stored = await db.collection('qr_codes').findOne({ _id: id });
  assert.ok(!JSON.stringify(stored).includes(proof));
  assert.ok(!JSON.stringify(stored).includes(owner));
  const results = await Promise.all(Array.from({ length: 16 }, () => post('open', { id, proof })));
  assert.equal(results.filter((r) => r.status === 200).length, 3);
  assert.equal(results.filter((r) => r.status === 410).length, 13);
  for (const r of results) {
    const body = await r.json();
    if (r.status === 200) assert.equal(body.ciphertext, ciphertext);
    else assert.deepEqual(body, { error: 'QR code expired', code: 'QR_EXPIRED' });
  }
  assert.equal((await post('status', { id })).status, 410);
  assert.equal((await db.collection('qr_codes').findOne({ _id: id }))?.ciphertext, undefined);
  const free = await create({ limit: null, locked: false });
  for (let i = 0; i < 3; i++)
    assert.equal((await post('open', { id: free.id, proof })).status, 200);
  assert.equal((await post('revoke', free)).status, 204);
  assert.equal((await post('open', { id: free.id, proof })).status, 410);
  const timed = await create({ expires: new Date(Date.now() + 60000).toISOString() });
  assert.equal((await post('open', { id: timed.id, proof })).status, 200);
  await db
    .collection('qr_codes')
    .updateOne({ _id: timed.id }, { $set: { expires: new Date(Date.now() - 1000) } });
  assert.equal((await post('open', { id: timed.id, proof })).status, 410);
  assert.equal((await post('status', { id: timed.id })).status, 410);
});
