import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';

const origin = 'https://events.example.org';
const owner = 'owner@example.org';
Object.assign(process.env, {
  NODE_ENV: 'test',
  APP_ORIGIN: origin,
  JWT_SECRET: randomUUID(),
  MONGODB_URI: 'mongodb://127.0.0.1:27017/forms_' + randomUUID().replaceAll('-', ''),
  FORMFORGE_WEBHOOK_URL: 'https://hooks.example.org/inbox',
  FORMFORGE_WEBHOOK_OWNER: owner,
  FORMFORGE_WEBHOOK_SECRET: randomUUID(),
  MAILTRAP_API_TOKEN: 'fake',
  MAIL_FROM: 'test@example.org',
  MAILTRAP_INBOX_ID: '123'
});
const { app } = await import('../dist/app.js');
const { accounts, db, client, connect } = await import('../dist/config/database.js');

const { credentials } = await import('../dist/utils/crypto.js');
const { removeAccount } = await import('../dist/services/account-removal.js');
test('FormForge enforces permissions, grading, quotas and revocation', async (t) => {
  await connect();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  const api = 'http://127.0.0.1:' + server.address().port + '/api/';
  const real = globalThis.fetch;

  const notices = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).startsWith(api)) return real(url, init);
    assert.ok(
      String(url).startsWith('https://sandbox.api.mailtrap.io/') ||
        url === process.env.FORMFORGE_WEBHOOK_URL
    );
    notices.push({ url, init });
    return Response.json({ success: true });
  });
  const password = randomUUID(),
    identity = await credentials(password);
  async function login(email) {
    await accounts.insertOne({
      ...identity,
      _id: email,
      email,
      name: 'Member',
      owner: randomUUID(),
      emailVerifiedAt: new Date()
    });
    const headers = { origin, 'content-type': 'application/json' };
    const res = await fetch(api + 'auth/login', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password })
    });
    assert.equal(res.status, 200);
    headers.cookie = res.headers.get('set-cookie').split(';')[0];
    const { id } = await (await fetch(api + 'auth/tool-session', { headers })).json();
    return async (path, body, expected = 200) => {
      const result = await fetch(api + 'forms/' + path + '?member=' + id, {
        headers,
        method: body ? 'POST' : 'GET',
        body: JSON.stringify(body)
      });
      const data = await result.json();
      if (expected) assert.equal(result.status, expected, JSON.stringify(data).slice(0, 260));
      return expected ? data : result.status;
    };
  }
  const other = 'team@example.org';
  const host = await login(owner),
    team = await login(other);
  const first = randomUUID(),
    second = randomUUID(),
    upload = randomUUID();
  const config = {
    title: 'Course',
    description: 'A quiz',
    banner: '',
    event: '',
    theme: 'Forest',
    limit: 2,
    deadline: '',
    unique: true,
    quiz: true,
    pass: 100,
    issuer: 'Example',
    notify: true,
    hook: true,
    thanks: 'Thanks',
    questions: [
      {
        id: first,
        kind: 'yesno',
        label: 'Ready?',
        required: true,
        page: 1,
        options: [],
        correct: 'Yes'
      },
      {
        id: second,
        kind: 'text',
        label: 'Why?',
        required: true,
        page: 2,
        options: [],
        correct: '',
        when: { id: first, equals: 'No' }
      },
      {
        id: upload,
        kind: 'file',
        label: 'Evidence',
        required: false,
        page: 2,
        options: [],
        correct: ''
      }
    ]
  };
  const f = await host('create', config, 201);
  const path = 'forms/public/' + f.id;
  const get = async (endpoint, code = 200, key = '') => {
    const result = await real(api + endpoint, {
      headers: key ? { authorization: 'Bearer ' + key } : {}
    });
    assert.equal(result.status, code, endpoint);
    return result.json();
  };
  await get(path, 404);
  await team(f.id, undefined, 403);
  await host(f.id, { op: 'team', version: 1, role: 'viewer', email: other });
  await team(f.id, { op: 'publish', version: 2 }, 403);
  await team(f.id, { op: 'save', config, version: 2 }, 403);
  await host(f.id, { op: 'team', version: 2, role: 'editor', email: other });
  await team(f.id, { op: 'save', config, version: 3 });
  await host(f.id, { op: 'publish', version: 3 }, 409);
  const { secret } = await host(f.id, { op: 'key', version: 4 });
  const live = await host(f.id, { op: 'publish', version: 5 });
  const publicData = await get(path);
  assert.equal(publicData.questions[0].correct, '');
  for (const key of ['owner', 'rows', 'team', 'key', 'hook', 'notify'])
    assert.ok(!(key in publicData));
  const file = 'data:application/pdf;base64,JVBERi0xLjQK';
  const send = (email, answers, version = live.version) =>
    real(api + path, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ version, email, name: 'Test', consent: true, answers })
    });
  const answers = { [first]: 'Yes', [second]: 'invisible', [upload]: file };
  assert.equal((await send(owner, answers, 1)).status, 409);
  assert.equal((await send(owner, { [first]: 'No' })).status, 400);
  assert.equal((await send(owner, { [first]: ' No ' })).status, 400);
  assert.equal((await send(owner, { ...answers, [upload]: 'invalid' })).status, 400);
  const same = await Promise.all([
    send('Guest@example.org', answers),
    send('guest@example.org', answers)
  ]);
  assert.deepEqual(same.map((r) => r.status).toSorted(), [201, 409]);
  const receipt = await same.find((r) => r.status === 201).json();
  assert.equal(receipt.score, 1);
  const verification = 'certificates/verify/' + receipt.certificate;
  assert.equal((await get(verification)).name, 'Test');
  const wrong = { [first]: 'No', [second]: 'Not yet' };
  const race = await Promise.all([
    send('two@example.org', wrong),
    send('three@example.org', wrong)
  ]);
  assert.deepEqual(race.map((r) => r.status).toSorted(), [201, 409]);
  assert.equal((await race.find((r) => r.status === 201).json()).certificate, undefined);
  await get(path, 409);
  const endpoint = 'forms/v1/' + f.id + '/responses';
  await get(endpoint, 401);
  const report = await get(endpoint, 200, secret);
  assert.equal(report.rows.length, 2);
  assert.equal(report.rows[0].answers[second], undefined);
  assert.equal(report.rows[0].attachment, undefined);
  assert.equal((await team(f.id + '/files/' + receipt.id)).data, file);
  assert.equal(notices.length, 4);
  for (const notice of notices.filter((n) => n.url === process.env.FORMFORGE_WEBHOOK_URL)) {
    assert.ok(notice.init.headers['X-FormForge-Signature']);
    assert.ok(!notice.init.body.includes('@'));
  }
  const rotated = await host(f.id, { op: 'key', version: 6 });
  await get(endpoint, 401, secret);
  await get(endpoint, 200, rotated.secret);
  await host(f.id, { op: 'revoke', version: 7 });
  await get(endpoint, 401, rotated.secret);
  await host(f.id, { op: 'team', version: 8, role: 'remove', email: other });
  await team(f.id + '/responses', undefined, 403);
  await host(f.id, { op: 'pause', version: 9 });
  await host(f.id, { op: 'save', config: { ...config, title: 'Changed' }, version: 10 }, 409);
  await host(f.id, { op: 'remove', version: 10, response: receipt.id });
  await get(verification, 404);
  await host(f.id, {
    op: 'save',
    version: 11,
    config: { ...config, deadline: '2020-01-01T00:00:00.000Z' }
  });
  await host(f.id, { op: 'publish', version: 12 }, 409);
  await removeAccount(await accounts.findOne({ email: owner }));
  assert.equal(await db.collection('forms').countDocuments(), 0);
});
