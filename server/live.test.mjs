import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';

const email = 'owner@example.org';
const password = randomUUID();
const origin = 'https://example.org';
Object.assign(process.env, {
  NODE_ENV: 'test',
  ADMIN_EMAILS: email,
  JWT_SECRET: randomUUID(),
  APP_ORIGIN: origin,
  MONGODB_URI: 'mongodb://127.0.0.1:27017/live_' + randomUUID().replaceAll('-', '')
});
const { app } = await import('./dist/app.js');
const { accounts, db, client, connect } = await import('./dist/config/database.js');
const { credentials } = await import('./dist/utils/crypto.js');
const { startScheduler } = await import('./dist/services/schedule.js');

test('scoped updates and scheduled wakeups', async (t) => {
  await connect();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  const identity = await credentials(password);
  for (const address of [email, 'editor@example.org', 'admin@example.org'])
    await accounts.insertOne({
      ...identity,
      _id: address,
      email: address,
      owner: randomUUID(),
      name: 'Tester',
      emailVerifiedAt: new Date(),
      access: address === 'admin@example.org' ? 'Admin' : 'Blog editor'
    });
  let cookie = '';
  async function request(path, method = 'GET', body, status = 200, session = cookie, extra = {}) {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method,
      signal: AbortSignal.timeout(3500),
      body: JSON.stringify(body),
      headers: { cookie: session, origin, 'content-type': 'application/json', ...extra }
    });
    assert.equal(res.status, status, path + ' returned ' + res.status);
    if (path === 'auth/login' && status === 200) return res.headers.get('set-cookie').split(';')[0];
    return res.status === 204 ? null : res.json();
  }
  const tools = (path, ...args) => request('admin/tools/' + path, ...args);
  const updates = 'admin/updates';
  const login = (address) => request('auth/login', 'POST', { email: address, password }, 200, '');
  const editor = await login('editor@example.org');
  await request(updates, 'GET', undefined, 401, '');
  await request(updates, 'GET', undefined, 403, editor);
  const admin = await login('admin@example.org');
  cookie = await login(email);
  await request(updates + '?since=bad', 'GET', undefined, 400);
  const current = (session, headers) => request(updates, 'GET', undefined, 200, session, headers);

  // Independent writes (like the audit record) can arrive in either order.
  async function changed(before, topic, path = updates) {
    let next = before;
    for (let attempt = 0; attempt < 12; attempt++) {
      next = await request(path + (path.includes('?') ? '&' : '?') + 'since=' + next.cursor);
      if (next.tokens[topic] !== before.tokens[topic]) return next;
    }
    assert.fail('Missing update for ' + topic);
  }
  await t.test('contact wakes the inbox without exposing message contents', async () => {
    const initial = await current();
    const [event] = await Promise.all([
      changed(initial, 'inbox'),
      request(
        'contact',
        'POST',
        { name: 'Guest', email: 'guest@example.org', message: 'Private text' },
        201,
        ''
      )
    ]);
    assert.notEqual(event.cursor, initial.cursor);
    assert.doesNotMatch(JSON.stringify(event), /Guest|Private text|example.org/);
    const other = await current(admin);
    const feed = await tools('notices');
    await tools('notices', 'PATCH', { ids: feed.map((n) => n.id) });
    await changed(event, 'receipts');
    assert.equal((await current(admin)).tokens.receipts, other.tokens.receipts);
  });
  await t.test('private stores, applications and account changes are isolated', async () => {
    const { id } = await request('admin/applications', 'POST', { name: 'Example' }, 201);
    const headers = { 'X-Application-Id': id };
    await request(updates, 'GET', undefined, 404, admin, headers);
    const appSnapshot = await current(cookie, headers);
    assert.equal(appSnapshot.tokens.inbox, undefined);
    const before = await current();
    const other = await current(admin);
    await request('state/kanban', 'PUT', { columns: { backlog: [], inProgress: [], done: [] } });
    await changed(before, 'kanban');
    assert.equal((await current(admin)).tokens.kanban, other.tokens.kanban);
    assert.equal((await current(cookie, headers)).tokens.kanban, appSnapshot.tokens.kanban);
    const personal = 'auth/me/updates';
    const user = await request(personal);
    await request('auth/me', 'PATCH', { name: 'Updated Owner' });
    await changed(user, 'identity', personal);
    const previous = await changed(before, 'accounts');
    await request('auth/logout', 'POST', {}, 200, '');
    assert.equal((await current()).tokens.accounts, previous.tokens.accounts);
  });
  await t.test(
    'public views catch up after reconnect and expose only their own topic',
    async () => {
      for (const [path, topic] of [
        ['screens/updates', 'screens'],
        ['auth/registration/updates', 'registration']
      ]) {
        const before = await request(path, 'GET', undefined, 200, '');
        assert.deepEqual(Object.keys(before.tokens), [topic]);
        if (topic === 'screens') {
          const text = { title: 'Custom', description: 'Message' };
          await tools('screens', 'PUT', { missing: text, error: text, maintenance: text });
        } else await request('admin/registration', 'PATCH', { inviteOnly: true });
        const after = await changed(before, topic, path);
        assert.equal((await request(path)).cursor, after.cursor);
      }
    }
  );
  await t.test('visits wake analytics subscribers only', async () => {
    const path = updates + '?analytics=1';
    const before = await request(path);
    await request('visit', 'POST', { path: '/blog', first: true }, 204, '');
    await changed(before, 'analytics', path);
    assert.equal((await current()).tokens.analytics, undefined);
  });
  await t.test(
    'signing out another session wakes the device view and invalidates access',
    async () => {
      const initial = await current();
      const other = await login(email);
      const signedIn = await changed(initial, 'devices');
      await request('auth/logout', 'POST', {}, 200, other);
      await changed(signedIn, 'devices');
      await request(updates, 'GET', undefined, 401, other);
    }
  );
  await t.test('maintenance starts and ends before the safety interval', async (t) => {
    const stop = startScheduler();
    t.after(stop);
    const { revision } = await tools('schedule');
    const now = Date.now();
    await tools('schedule', 'POST', {
      revision,
      window: {
        start: new Date(now + 400).toISOString(),
        end: new Date(now + 1400).toISOString()
      }
    });
    const watch = (since) => request('portfolio/updates?since=' + since);
    const start = await watch(revision + 1);
    assert.equal((await request('portfolio', 'GET', undefined, 503)).maintenance, true);
    const end = await watch(start.revision);
    assert.equal(end.revision, start.revision + 1);
    assert.equal((await request('portfolio')).maintenance, false);
  });
});
