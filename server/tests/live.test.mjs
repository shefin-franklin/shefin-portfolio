import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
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
const { app } = await import('../dist/app.js');
const { accounts, db, client, connect } = await import('../dist/config/database.js');
const { credentials } = await import('../dist/utils/crypto.js');
const { startScheduler } = await import('../dist/services/schedule.js');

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
  async function changed(before, topic, path = updates, session = cookie) {
    let next = before;
    for (let attempt = 0; attempt < 12; attempt++) {
      next = await request(
        path + (path.includes('?') ? '&' : '?') + 'since=' + next.cursor,
        'GET',
        undefined,
        200,
        session
      );
      if (next.tokens[topic] !== before.tokens[topic]) return next;
    }
    assert.fail('Missing update for ' + topic);
  }
  await t.test('tool updates are scoped by creator and include anonymous opens', async () => {
    const { id: member } = await request('auth/tool-session');
    const links = 'auth/me/updates?tool=links';
    const qr = 'auth/me/updates?tool=qr';
    const other = await request(links, 'GET', undefined, 200, admin);
    const initial = await request(links);
    const before = await request(qr);
    assert.equal(initial.tokens.qr, undefined);
    const created = await request(
      'short-links/create',
      'POST',
      { member, destination: 'https://example.net/page', expires: null, limit: 2 },
      201
    );
    const after = await changed(initial, 'links', links);
    await request('short-links/go/' + created.link.slug, 'GET', undefined, 200, '');
    await changed(after, 'links', links);
    assert.equal(
      (await request(links, 'GET', undefined, 200, admin)).tokens.links,
      other.tokens.links
    );
    assert.equal((await request(qr)).tokens.qr, before.tokens.qr);
    const proof = 'a'.repeat(64);
    const { id } = await request(
      'qr/create',
      'POST',
      { member, proof, ciphertext: 'b'.repeat(50), locked: false, expires: null, limit: 2 },
      201
    );
    const issued = await changed(before, 'qr', qr);
    await request('qr/open', 'POST', { id, proof }, 200, '');
    await changed(issued, 'qr', qr);
  });
  await t.test('switching accounts wakes the previous private view', async () => {
    const first = await login('editor@example.org');
    const path = 'auth/me/updates?tool=qr';
    const initial = await request(path, 'GET', undefined, 200, first);
    const another = await login('editor@example.org');
    const baseline = await changed(initial, 'identity', path, first);
    await request('auth/login', 'POST', { email, password }, 200, another);
    const result = await changed(baseline, 'identity', path, first);
    assert.equal(result.tokens.qr, baseline.tokens.qr);
    await request('auth/me', 'GET', undefined, 401, another);
  });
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
  await t.test(
    'Christmas decorations update live and stay separate from profile edits',
    async () => {
      const path = 'admin/portfolio/christmas';
      const before = await request('admin/portfolio');
      assert.deepEqual(before.christmas, { enabled: false, snow: true });
      const change = { revision: before.revision, christmas: { enabled: true, snow: false } };
      await request(path, 'PATCH', change, 401, '');
      await request(path, 'PATCH', change, 403, editor);
      await request(path, 'PATCH', { ...change, maintenance: true }, 400);
      await request(path, 'PATCH', { ...change, christmas: { enabled: true, snow: 'no' } }, 400);

      const [live, saved] = await Promise.all([
        request(
          'portfolio/updates?since=' + before.revision + '&view=home',
          'GET',
          undefined,
          200,
          ''
        ),
        request(path, 'PATCH', change, 200, admin)
      ]);
      assert.deepEqual(live.page.profile.christmas, change.christmas);
      assert.equal(saved.revision, before.revision + 1);
      assert.equal(live.revision, saved.revision);
      await request(path, 'PATCH', change, 409);
      const same = await request(path, 'PATCH', { ...change, revision: saved.revision });
      assert.equal(same.revision, saved.revision);

      // A dashboard built before the switches existed omits this field.
      const legacy = await request('admin/portfolio', 'PUT', { ...saved, christmas: undefined });
      assert.deepEqual(legacy.christmas, change.christmas);
      const off = await request(path, 'PATCH', {
        revision: legacy.revision,
        christmas: before.christmas
      });
      assert.deepEqual(off.christmas, before.christmas);
    }
  );
  await t.test(
    'chat switches are live, admin-only, independent of drafts and enforced on AI requests',
    async (t) => {
      delete process.env.SUPPORT_AI_URL;
      const path = 'admin/portfolio/support';
      const before = await request('admin/portfolio');
      const defaultState = { enabled: true, ai: false };
      assert.deepEqual(before.support, defaultState);
      const off = { support: { enabled: false, ai: false }, revision: before.revision };
      const ai = { enabled: true, ai: true };
      await request(path, 'PATCH', off, 401, '');
      await request(path, 'PATCH', off, 403, editor);
      await request(path, 'PATCH', { ...off, maintenance: true }, 400);
      await request(path, 'PATCH', { ...off, support: ai }, 400);
      const [live, saved] = await Promise.all([
        request('portfolio/updates?view=home&since=' + before.revision, 'GET', undefined, 200, ''),
        request(path, 'PATCH', off, 200, admin)
      ]);
      assert.equal(live.page.profile.support.enabled, false);
      assert.equal((await request('support', 'GET', undefined, 200, '')).enabled, false);
      await request(path, 'PATCH', off, 409);
      const legacy = await request('admin/portfolio', 'PUT', { ...saved, support: undefined });
      assert.deepEqual(legacy.support, off.support);

      const calls = [];
      const model = createServer(async (req, res) => {
        let body = '';
        for await (const chunk of req) body += chunk;
        const { messages } = JSON.parse(body);
        const input = JSON.parse(messages.at(-1).content);
        calls.push({ input, key: req.headers.authorization, cookie: req.headers.cookie });
        const reply =
          input.question === 'link'
            ? { topic: 'qr', answer: 'Go to https://example.org' }
            : input.question === 'recovery'
              ? { topic: 'password', answer: 'Unsafe recovery advice' }
              : { topic: 'qr', answer: 'Choose Download PNG.' };
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] }));
      }).listen(0, '127.0.0.1');
      await once(model, 'listening');
      process.env.SUPPORT_AI_URL =
        'http://127.0.0.1:' + model.address().port + '/v1/chat/completions';
      process.env.SUPPORT_AI_KEY = 'test-provider-credential';
      t.after(() => {
        model.close();
        delete process.env.SUPPORT_AI_URL;
        delete process.env.SUPPORT_AI_KEY;
      });
      const probe = path + '/test';
      await request(probe, 'POST', {}, 403, editor);
      await request(probe, 'POST', { question: 'custom' }, 400);
      assert.equal((await request(probe, 'POST', {}, 200, admin)).ok, true);
      assert.equal(calls.pop().input.question, 'How do I download a QR code as a PNG?');
      const ask = (question, status = 200, extra = {}) =>
        request('support', 'POST', { question, context: 'qr', ...extra }, status, '');
      await ask('test', 403);
      const on = await request(path, 'PATCH', { revision: legacy.revision, support: ai });
      assert.equal((await request('support')).ai, true);
      await ask('password: private', 400);
      await ask('test', 400, { context: 'constructor' });
      await ask('test', 400, { messages: [] });
      assert.equal(calls.length, 0);
      assert.deepEqual(await ask('How do I save it?'), {
        topic: 'qr',
        answer: 'Choose Download PNG.'
      });
      assert.deepEqual(calls, [
        {
          input: { question: 'How do I save it?', previousTopic: 'qr' },
          key: 'Bearer test-provider-credential',
          cookie: undefined
        }
      ]);
      const recovery = await ask('recovery');
      assert.match(recovery.answer, /reset page/);
      const failed = await ask('link', 503);
      assert.ok(!JSON.stringify(failed).includes('example.org'));
      await request(path, 'PATCH', { revision: on.revision, support: defaultState });
      await ask('disabled', 403);
      await ask('quota', 429);
      assert.equal(calls.length, 3);
    }
  );
  await t.test('public snapshots exclude hidden content and match the saved revision', async () => {
    const site = await request('admin/portfolio');
    const [post, second] = site.blog;
    const address = 'portfolio/updates?since=' + site.revision + '&view=';
    for (const invalid of ['admin', 'blog&slug=../admin', 'home&slug=test', 'blog&view=projects']) {
      await request(address + invalid, 'GET', undefined, 400, '');
    }
    const watch = (view) => request(address + view, 'GET', undefined, 200, '');
    const visible = { ...post, content: 'Only on the article page' };
    const privateEntry = { ...post, slug: 'hidden', title: 'Secret draft', published: false };
    const scheduled = {
      ...post,
      slug: 'future',
      title: 'Secret schedule',
      published: true,
      publishAt: new Date(Date.now() + 600000).toISOString()
    };
    const [home, list, detail, missing, saved] = await Promise.all([
      watch('home'),
      watch('blog'),
      watch('blog&slug=' + post.slug),
      watch('blog&slug=hidden'),
      request('admin/portfolio', 'PUT', {
        ...site,
        blog: [privateEntry, scheduled, visible, second]
      })
    ]);
    for (const result of [home, list, detail, missing]) {
      assert.equal(result.revision, saved.revision);
      assert.equal(result.page.revision, result.revision);
      assert.doesNotMatch(
        JSON.stringify(result),
        /Secret draft|Secret schedule|example.org|submissions|history/
      );
    }
    assert.equal(home.page.kind, 'home');
    assert.deepEqual(home.page.blog, list.page.items);
    assert.equal(list.page.items.length, 2);
    assert.equal(list.page.items[0].content, undefined);
    assert.equal(detail.page.item.content, visible.content);
    assert.deepEqual(detail.page.next, { slug: second.slug, title: second.title });
    assert.deepEqual(missing.page, { kind: 'missing', revision: saved.revision });
    // A save between connections must produce the same snapshot on reconnect.
    assert.deepEqual(await watch('blog'), list);
    const index = await request('portfolio?view=discovery');
    assert.deepEqual(
      index.posts.map((item) => item.path),
      ['/blog/' + post.slug, '/blog/' + second.slug]
    );
    assert.doesNotMatch(
      JSON.stringify(index),
      /Secret draft|Secret schedule|Only on the article page/
    );
    assert.deepEqual(
      index.pages.filter((page) => page.modified).map((page) => page.path),
      ['/', '/blog', '/blog/' + post.slug]
    );
    const stamp = index.pages.find((page) => page.path === '/blog/' + post.slug).modified;
    assert.ok(stamp);
    assert.equal(detail.page.modified, stamp);
    assert.equal(list.page.modified, index.pages.find((page) => page.path === '/blog').modified);
    assert.equal(home.page.modified, index.pages.find((page) => page.path === '/').modified);
    const head = await fetch(
      'http://127.0.0.1:' + server.address().port + '/api/portfolio?view=blog&slug=' + post.slug
    );
    assert.equal(head.headers.get('X-Page-Modified'), stamp);
    await head.text();
    const paused = await request('admin/portfolio/maintenance', 'PATCH', {
      maintenance: true,
      revision: saved.revision
    });
    await request('portfolio?view=discovery', 'GET', undefined, 503);
    const closed = await watch('blog&slug=' + post.slug);
    assert.deepEqual(closed.page, { kind: 'maintenance', revision: paused.revision });
    await request('admin/portfolio/maintenance', 'PATCH', {
      maintenance: false,
      revision: paused.revision
    });
    assert.equal((await watch('blog&slug=' + post.slug)).page.kind, 'detail');
    assert.deepEqual(await request('portfolio?view=discovery'), index);
  });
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
