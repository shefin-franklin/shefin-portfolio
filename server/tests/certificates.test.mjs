import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';

const origin = 'https://example.org';
Object.assign(process.env, {
  NODE_ENV: 'test',
  ADMIN_EMAILS: 'owner@example.org',
  JWT_SECRET: randomUUID(),
  APP_ORIGIN: origin,
  MONGODB_URI: 'mongodb://127.0.0.1:27017/cert_test_' + randomUUID().replaceAll('-', '')
});
const { app } = await import('../dist/app.js');
const { db, connect, client } = await import('../dist/config/database.js');
test('Certificate issuance, privacy and revocation', async (t) => {
  await connect();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  const api = 'http://127.0.0.1:' + server.address().port + '/api/';
  const request = (path, body, cookie = '') =>
    fetch(api + path, {
      method: body ? 'POST' : 'GET',
      headers: { origin, 'content-type': 'application/json', cookie },
      body: JSON.stringify(body)
    });
  const { credentials } = await import('../dist/utils/crypto.js');
  const password = randomUUID();
  const hash = await credentials(password);
  async function login(email) {
    const owner = randomUUID();
    await db.collection('accounts').insertOne({
      _id: email,
      owner,
      email,
      name: 'Member',
      emailVerifiedAt: new Date(),
      ...hash
    });
    const res = await request('auth/login', { email, password });
    assert.equal(res.status, 200);
    const cookie = res.headers.get('set-cookie').split(';')[0];
    const { id: member } = await (await request('auth/tool-session', undefined, cookie)).json();

    return { member, cookie };
  }
  const user = await login('issuer@example.org'),
    other = await login('visitor@example.org');
  const details = { title: 'Sample', issuer: 'Test', date: '2026-03-15' };
  const input = { member: user.member, names: ['Alex', 'John'], ...details };
  const issue = (body) => request('certificates/issue', body, user.cookie);
  assert.equal((await request('certificates/issue', input)).status, 401);
  assert.equal((await issue({ ...input, names: [' '] })).status, 400);
  assert.equal((await issue({ ...input, names: Array(51).fill('A') })).status, 400);
  assert.equal((await issue({ ...input, member: other.member })).status, 409);
  const response = await issue(input);
  assert.equal(response.status, 201);
  const batch = await response.json();
  const verify = () => request('certificates/verify/' + batch.recipients[1].id);
  assert.notEqual(batch.recipients[0].id, batch.recipients[1].id);
  const mine = async (account) =>
    (await request('certificates/mine?member=' + account.member, undefined, account.cookie)).json();
  assert.deepEqual(await mine(other), []);
  assert.deepEqual(await mine(user), [batch]);
  const revoke = (account) =>
    request('certificates/revoke', { batch: batch['_id'], member: account.member }, account.cookie);
  await revoke(other);
  const publicRecord = await verify();
  assert.match(publicRecord.headers.get('cache-control'), /no-store/);
  assert.deepEqual(await publicRecord.json(), { name: 'John', ...details });
  assert.equal((await revoke(user)).status, 204);
  assert.equal((await verify()).status, 404);
  assert.deepEqual(await mine(user), []);
  const fresh = await (await issue(input)).json();
  const account = await db.collection('accounts').findOne({ email: 'issuer@example.org' });
  const { removeAccount } = await import('../dist/services/account-removal.js');
  assert.equal(await removeAccount(account), 'removed');
  assert.equal((await request('certificates/verify/' + fresh.recipients[0].id)).status, 404);
});
