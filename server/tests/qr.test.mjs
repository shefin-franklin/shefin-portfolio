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
const { app } = await import('../dist/app.js');
const { db, connect, client } = await import('../dist/config/database.js');

test('QR projects, access checks and atomic scan limits', async (t) => {
  await connect();
  await t.test(
    'QR project migration preserves admin changes and does not re-add deletions',
    async () => {
      const { initial } = await import('../dist/shared/portfolio-defaults.js');
      const { seedQrProject } = await import('../dist/services/seed-projects.js');
      const { load, commit, collection, backups } =
        await import('../dist/services/portfolio-store.js');
      const { qrEntry } = await import('../dist/shared/qr-project.js');
      const other = { ...initial.projects[2], title: 'Editor changes' };
      await collection.insertOne({ _id: 'site', ...initial, projects: [other], revision: 12 });
      await seedQrProject();
      await seedQrProject();
      const state = await load();
      assert.deepEqual(state.approved.projects, [qrEntry, other]);
      assert.equal(state.approved.revision, 13);
      assert.deepEqual((await backups.findOne({ _id: 12 })).site.projects, [other]);
      state.approved.projects.shift();
      assert.ok(await commit(state));
      await seedQrProject();
      assert.deepEqual((await load()).approved.projects, [other]);
      const draft = { ...qrEntry, published: false, title: 'Private draft', slug: 'custom-qr' };
      await collection.updateOne(
        { _id: 'site' },
        { $unset: { qrSeeded: 1 }, $set: { projects: [draft] } }
      );
      await seedQrProject();
      assert.deepEqual((await load()).approved.projects, [draft]);
    }
  );
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  const api = 'http://127.0.0.1:' + server.address().port + '/api/';
  const publicQr = async () => (await fetch(api + 'portfolio?view=qr')).json();
  assert.deepEqual((await publicQr()).projects, []);
  await db
    .collection('portfolio')
    .updateOne({ _id: 'site' }, { $set: { 'projects.0.published': true } });
  const visible = await publicQr();
  assert.equal(visible.projects[0].slug, 'custom-qr');
  assert.equal(visible.projects[0].content, '');
  assert.deepEqual(visible.blog, []);
  const post = (path, data, cookie = '') =>
    fetch(api + 'qr/' + path, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', cookie },
      body: JSON.stringify(data)
    });
  const { credentials, digest } = await import('../dist/utils/crypto.js');
  const password = randomUUID();
  const hash = await credentials(password);
  const login = async (email) => {
    const owner = randomUUID();
    await db
      .collection('accounts')
      .insertOne({ _id: randomUUID(), owner, email, name: 'Member', ...hash });
    const response = await fetch(api + 'auth/login', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const session = await fetch(api + 'qr/session', { headers: { cookie } });
    assert.deepEqual(await session.json(), { name: 'Member', id: digest('qr:' + owner) });
    return { cookie, member: digest('qr:' + owner) };
  };
  assert.equal(await (await fetch(api + 'qr/session')).json(), null);
  const { cookie, member } = await login('artist@example.org');
  const other = await login('second@example.org');
  const proof = randomBytes(32).toString('hex');
  const ciphertext = randomBytes(90).toString('base64url');
  const initial = {
    member,
    label: 'Conference',
    proof,
    ciphertext,
    limit: 3,
    locked: true,
    expires: null
  };
  for (const action of ['mine', 'create', 'pause', 'label', 'revoke']) {
    assert.equal((await post(action, initial)).status, 401);
  }
  assert.equal((await post('create', initial, other.cookie)).status, 409);
  const create = async (changes) => {
    const res = await post('create', { ...initial, ...changes }, cookie);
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
    assert.equal((await post('create', { ...initial, ...changes }, cookie)).status, 400);
  }
  const { id } = await create({});
  const mine = (user = cookie, key = member) =>
    post('mine', { member: key, page: 0 }, user).then((r) => r.json());
  assert.deepEqual(await mine(other.cookie, other.member), { items: [], more: false });
  assert.equal((await post('mine', { member, page: 0 }, other.cookie)).status, 409);
  assert.equal((await post('pause', { id, paused: true }, other.cookie)).status, 404);
  assert.equal((await post('revoke', { id }, other.cookie)).status, 404);
  assert.equal((await post('pause', { id, paused: true }, cookie)).status, 204);
  assert.equal((await post('status', { id })).status, 423);
  assert.equal((await post('open', { id, proof })).status, 423);
  const [row] = (await mine()).items;
  assert.deepEqual(Object.keys(row).toSorted(), [
    'created',
    'expires',
    'id',
    'label',
    'locked',
    'opens',
    'paused',
    'remaining'
  ]);
  assert.equal(row.label, 'Conference');
  assert.equal(row.paused, true);
  assert.equal(row.opens, 0);
  await t.test('private QR labels, filtered searches and concurrent renames', async () => {
    const edit = { member, id, previous: 'Conference', label: 'New [QR] + Expo' };
    assert.equal((await post('label', edit, other.cookie)).status, 409);
    assert.equal(
      (await post('label', { ...edit, member: other.member }, other.cookie)).status,
      409
    );
    assert.equal((await post('label', { ...edit, label: 'x'.repeat(61) }, cookie)).status, 400);
    assert.equal((await post('label', edit, cookie)).status, 204);
    assert.equal((await post('label', { ...edit, label: 'Old tab' }, cookie)).status, 409);
    const listed = async (query) => {
      const result = await post('mine', { member, page: 0, ...query }, cookie);
      assert.equal(result.status, 200);
      return (await result.json()).items;
    };
    const result = await listed({ search: '[qr] +', filter: 'paused', order: 'popular' });
    assert.deepEqual(result, [{ ...row, label: edit.label }]);
    assert.equal((await listed({ search: id.slice(0, 8), filter: 'locked' }))[0].id, id);
    assert.deepEqual(await listed({ filter: 'expiring' }), []);
    assert.deepEqual(await listed({ filter: 'active' }), []);
    assert.deepEqual(await listed({ search: '.*' }), []);
    assert.equal((await post('mine', { member, page: 0, filter: 'expired' }, cookie)).status, 400);
    assert.equal(
      (await post('label', { ...edit, previous: edit.label, label: '' }, cookie)).status,
      204
    );
    assert.equal((await mine()).items[0].label, '');
  });
  assert.equal((await post('pause', { id, paused: false }, cookie)).status, 204);
  const owner = randomBytes(32).toString('hex');
  assert.equal((await post('revoke', { id, owner: proof }, cookie)).status, 404);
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
  assert.equal((await mine()).items[0].opens, 3);
  assert.equal((await post('revoke', free, cookie)).status, 204);
  assert.deepEqual((await mine()).items, []);
  assert.equal((await post('open', { id: free.id, proof })).status, 410);
  const timed = await create({ expires: new Date(Date.now() + 60000).toISOString() });
  assert.equal((await post('open', { id: timed.id, proof })).status, 200);
  await db
    .collection('qr_codes')
    .updateOne({ _id: timed.id }, { $set: { expires: new Date(Date.now() - 1000) } });
  assert.equal((await post('open', { id: timed.id, proof })).status, 410);
  assert.equal((await post('status', { id: timed.id })).status, 410);
  assert.equal((await post('pause', { id: timed.id, paused: false }, cookie)).status, 404);
  assert.deepEqual((await mine()).items, []);
  // Codes printed before the account requirement still work for recipients.
  const legacy = randomBytes(16).toString('hex');
  await db.collection('qr_codes').insertOne({
    _id: legacy,
    proofHash: digest(proof),
    ciphertext,
    ownerHash: digest(owner),
    remaining: null,
    expires: null,
    locked: false
  });
  assert.equal((await post('open', { id: legacy, proof })).status, 200);
  assert.equal((await post('revoke', { id: legacy }, cookie)).status, 404);
  assert.equal((await post('revoke', { id: legacy, owner }, cookie)).status, 204);
  await db.collection('sessions').deleteMany({});
  assert.equal((await post('create', initial, cookie)).status, 401);
  assert.equal((await post('mine', { member, page: 0 }, cookie)).status, 401);
});
