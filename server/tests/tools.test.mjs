import assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';

const email = 'owner@example.org';
const password = randomUUID();
const origin = 'https://example.org';
Object.assign(process.env, {
  NODE_ENV: 'test',
  CLOUDINARY_CLOUD_NAME: '',
  CLOUDINARY_API_KEY: '',
  CLOUDINARY_API_SECRET: '',
  ADMIN_EMAILS: email,
  JWT_SECRET: randomUUID(),
  APP_ORIGIN: origin,
  MONGODB_URI: 'mongodb://127.0.0.1:27017/tools_' + randomUUID().replaceAll('-', '')
});
const { publicPage } = await import('../dist/shared/public-page.js');
const { app } = await import('../dist/app.js');
const { accounts, db, client, connect } = await import('../dist/config/database.js');
const { credentials } = await import('../dist/utils/crypto.js');
const { totp } = await import('../dist/services/security.js');
const { tick } = await import('../dist/services/schedule.js');
const { collection } = await import('../dist/services/portfolio-store.js');

test('site tools and access controls', async (t) => {
  await connect();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  await t.test('two limiter instances share a window and reset before TTL cleanup', async () => {
    const { mongoStore } = await import('../dist/middleware/shared-limit.js');
    const a = mongoStore('test'),
      b = mongoStore('test');
    const results = await Promise.all([a.increment('same'), b.increment('same')]);
    assert.deepEqual(results.map((x) => x.totalHits).toSorted(), [1, 2]);
    await db.collection('rate_limits').updateMany({}, { $set: { expires: new Date(0) } });
    assert.equal((await b.increment('same')).totalHits, 1);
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
      body: JSON.stringify(body),
      headers: { cookie: session, origin, 'content-type': 'application/json', ...extra }
    });
    assert.equal(res.status, status, path + ' returned ' + res.status);
    if (path === 'auth/login' && status === 200) return res.headers.get('set-cookie').split(';')[0];
    return res.status === 204 ? null : res.json();
  }
  const tools = (path, ...args) => request('admin/tools/' + path, ...args);
  const login = (factor, status = 200) =>
    request('auth/login', 'POST', { email, password, factor }, status, '');
  const editor = await request('auth/login', 'POST', { email: 'editor@example.org', password });
  await tools('health', 'GET', undefined, 403, editor);
  await t.test('only the latest accepted reset email can replace a delivered link', async (t) => {
    const { requestReset, ResetDeliveryError } = await import('../dist/services/recovery.js');
    const { digest } = await import('../dist/utils/crypto.js');
    const owner = randomUUID();
    const email = 'recover@example.org';
    const mail = {
      token: 'test',
      from: 'test@example.org',
      origin,
      url: 'https://provider.invalid/send',
      sandbox: false
    };
    const until = new Date(Date.now() + 600000);
    const current = () => accounts.findOne({ owner });
    const requestLink = () => requestReset(mail, email, undefined, owner);
    await accounts.insertOne({
      ...identity,
      owner,
      email,
      _id: email,
      name: 'Recovery',
      reset: 'previous',
      until
    });
    t.after(() => accounts.deleteOne({ owner }));
    const started = Promise.withResolvers();
    const delayed = Promise.withResolvers();
    let latest;
    let attempt = 0;
    t.mock.method(globalThis, 'fetch', async (_, init) => {
      attempt++;
      if (attempt === 1) return new Response(null, { status: 403 });
      if (attempt === 2) {
        started.resolve();
        await delayed.promise;
      } else if (attempt === 3) latest = JSON.parse(init.body).text.match(/#([a-f0-9]{64})/)[1];
      return Response.json({ success: true });
    });
    await assert.rejects(requestLink(), ResetDeliveryError);
    const previous = await current();
    assert.equal(previous.reset, 'previous');
    assert.deepEqual(previous.until, until);
    assert.equal(previous.resetRequest, undefined);
    const old = requestLink();
    await started.promise;
    assert.equal((await current()).reset, 'previous');
    assert.equal(await requestLink(), true);
    delayed.resolve();
    assert.equal(await old, false);
    const final = await current();
    assert.equal(final.reset, digest(latest));
    assert.equal(final.resetRequest, undefined);
  });
  await t.test('recovery quotas are independent across application accounts', async () => {
    const id = randomUUID();
    await db
      .collection('applications')
      .insertOne({ _id: id, name: 'Quota test', key: 'quota-test', owner: randomUUID() });
    // Invalid input exercises the limiter without invoking a mail provider.
    const invalid = { email: 'invalid-address' };
    const attempt = (path, status) => request(path + '/forgot', 'POST', invalid, status, '');
    for (let i = 0; i < 5; i++) await attempt('auth', 400);
    await attempt('auth', 429);
    await attempt('apps/' + id + '/auth', 400);
    await db.collection('applications').deleteOne({ _id: id });
  });
  await t.test(
    'workspace respects account scope and excludes secrets and exhausted codes',
    async () => {
      const member = (await request('auth/me', 'GET', undefined, 200, editor)).member;
      const { owner } = await accounts.findOne({ email: 'editor@example.org' });
      const base = { creator: owner, created: new Date(), expires: null, paused: false };
      const codes = db.collection('qr_codes');
      await codes.insertMany([
        { ...base, label: 'Open', remaining: null, opens: 2, ciphertext: 'secret' },
        { ...base, label: 'Used', remaining: 0, opens: 3 }
      ]);
      const links = db.collection('short_links');
      await links.insertMany([
        { ...base, _id: 'one', limit: 2, clicks: 1, destination: 'secret' },
        { ...base, _id: 'two', limit: null, clicks: 5, creator: 'another' }
      ]);
      const overview = (id, status) =>
        request('auth/overview', 'POST', { member: id }, status, editor);
      await overview('changed', 409);
      const data = await overview(member, 200);
      assert.equal(data.links.active, 1);
      assert.equal(data.links.count, 1);
      assert.equal(data.qr.count, 2);
      assert.doesNotMatch(JSON.stringify(data), /secret|Used|two/);
      assert.equal(data.links.refreshAfterMs, null);
      assert.equal(data.qr.refreshAfterMs, null);
      const older = { ...base, created: new Date(0), expires: new Date(Date.now() + 30000) };
      await links.insertMany([
        { ...older, _id: 'older', limit: null, clicks: 1 },
        { ...base, _id: 'third', limit: null, clicks: 0 },
        { ...base, _id: 'paused', paused: true, limit: null, clicks: 0 },
        { ...base, _id: 'old', limit: null, clicks: 0, expires: new Date(0) }
      ]);
      await codes.insertOne({ ...older, label: 'Temporary', paused: true, remaining: 1, opens: 1 });
      const update = await overview(member, 200);
      assert.equal(update.links.active, 3);
      assert.equal(update.qr.active, 1);
      assert.equal(update.links.recent.length, 3);
      assert.ok(
        update.links.recent.every((item) => item.label !== 'older' && !('expires' in item))
      );
      for (const summary of [update.links, update.qr]) {
        assert.ok(summary.refreshAfterMs > 0 && summary.refreshAfterMs <= 30000);
      }
      await links.insertOne({
        ...base,
        created: new Date(Date.now() + 10),
        _id: 'campaign',
        label: 'Summer launch',
        clicks: 2,
        limit: 2
      });
      const limited = await overview(member, 200);
      assert.deepEqual(limited.links.recent[0], {
        label: 'Summer launch',
        state: 'Limit reached',
        count: 2
      });
      assert.equal(limited.links.active, 3);
      await codes.deleteMany({});
      await links.deleteMany({});
    }
  );
  await t.test('cleanup recovers late writes and skips stale or interrupted removals', async () => {
    const { removeAccount, finishRemovals } = await import('../dist/services/account-removal.js');
    const account = await accounts.findOne({ email: 'editor@example.org' });
    const jobs = db.collection('account_removals');
    const links = db.collection('short_links');
    const live = { _id: 'live', creator: account.owner };
    await links.insertOne(live);
    assert.equal(await removeAccount({ ...account, version: 'outdated' }), 'stale');
    assert.equal(await jobs.countDocuments(), 0);
    const job = { accountId: account['_id'], portfolio: true, retryAt: new Date(0) };
    await jobs.insertOne({ ...job, owner: account.owner });
    await jobs.insertOne({ ...job, accountId: 'deleted', owner: 'gone' });
    await links.insertOne({ _id: 'late', creator: 'gone' });
    await finishRemovals();
    assert.equal(await jobs.countDocuments(), 0);
    assert.deepEqual(await links.findOne({ _id: 'late' }), { _id: 'late', removed: true });
    assert.deepEqual(await links.findOne({ _id: 'live' }), live);
    await links.deleteMany({});
  });
  await t.test('user profile edits are private, validated and conflict-safe', async () => {
    const account = (session) => request('auth/me', 'GET', undefined, 200, session);
    const current = await account(editor);
    assert.equal(current.background, 'twilight');
    assert.equal(current.palette, 'twilight');
    assert.equal(current.logoColor, '');
    const patch = {
      revision: current.revision,
      name: 'Updated member',
      bio: 'Example bio',
      website: 'example.org',
      photo: ''
    };
    for (const invalid of [
      { admin: true },
      { email: 'owner@example.org' },
      { website: 'javascript:alert(1)' },
      { photo: 'https://example.org/a.png' },
      { photo: 'data:image/png;base64,iVBORw0KGgoAAA' },
      { banner: 'https://example.org/a.png' },
      { banner: 'data:image/svg+xml;base64,SGVsbG8=' },
      { banner: 'data:image/webp;base64,UklGR' + 'A'.repeat(180000) },
      { logo: 'invalid' },
      { logoColor: 'url(https://example.org)' },
      { logoColor: '#fefefe00' },
      { palette: 'invalid' },
      { background: 'invalid' },
      { bio: 'x'.repeat(161) }
    ]) {
      await request('auth/me', 'PATCH', { ...patch, ...invalid }, 400, editor);
    }
    const art = {
      logo: 'prism',
      palette: 'forest',
      logoColor: '#aabbcc',
      background: 'gradient',
      banner:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWP4z8AAAAMBAQCc479ZAAAAAElFTkSuQmCC'
    };
    await request('auth/me', 'PATCH', { ...patch, ...art, photo: art.banner }, 200, editor);
    const member = await request('auth/tool-session', 'GET', undefined, 200, editor);
    assert.equal(member.logo, art.logo);
    assert.equal(member.banner, undefined);
    assert.equal(member.photo, undefined);
    await request('auth/me', 'PATCH', patch, 409, editor);
    const saved = await account(editor);
    assert.equal(saved.photo, art.banner);
    assert.equal(saved.newsletter, false);
    const optedIn = await request(
      'auth/login',
      'POST',
      { email: 'editor@example.org', password, newsletter: true },
      200,
      ''
    );
    const subscribed = await account(optedIn);
    assert.equal(subscribed.newsletter, true);
    await request(
      'auth/me',
      'PATCH',
      { ...patch, revision: saved.revision, newsletter: false },
      409,
      editor
    );
    await request(
      'auth/me',
      'PATCH',
      { ...patch, revision: subscribed.revision, newsletter: false },
      200,
      editor
    );
    assert.equal((await account(optedIn)).newsletter, false);
    const retained = await account(editor);
    assert.equal(retained.banner, art.banner);
    assert.equal(retained.background, art.background);
    assert.equal(retained.logo, art.logo);
    assert.equal(retained.palette, art.palette);
    assert.equal(retained.logoColor, art.logoColor);
    await request(
      'auth/me',
      'PATCH',
      { ...patch, revision: retained.revision, logoColor: '' },
      200,
      optedIn
    );
    assert.equal((await account(optedIn)).logoColor, '');
    await request('auth/logout', 'POST', {}, 200, optedIn);
    assert.equal(saved.bio, patch.bio);
    assert.equal(saved.website, 'https://example.org/');
    assert.equal(saved.admin, false);
    assert.equal(saved.verified, true);
    assert.notEqual(saved.revision, current.revision);
    await request('auth/me', 'PATCH', { name: 'Tester' }, 200, editor);
    assert.equal((await account(editor)).bio, patch.bio);
    await request('auth/password', 'POST', { password, current: password }, 400, editor);
  });
  await t.test('user session revocation is scoped and preserves this browser', async () => {
    const access = () =>
      request('auth/login', 'POST', { email: 'editor@example.org', password }, 200, '');
    const another = await access();
    const separate = await request(
      'auth/login',
      'POST',
      { email: 'admin@example.org', password },
      200,
      ''
    );
    const list = async (session) =>
      (await request('auth/devices', 'GET', undefined, 200, session)).sessions;
    const rows = await list(editor);
    assert.equal(rows.length, 2);
    const current = rows.find((d) => d.current);
    await request('auth/devices/' + current.id, 'DELETE', {}, 400, editor);
    await request('auth/devices/' + (await list(separate))[0].id, 'DELETE', {}, 200, editor);
    await request('auth/devices/' + rows.find((d) => !d.current).id, 'DELETE', {}, 200, editor);
    await request('auth/me', 'GET', undefined, 401, another);
    const third = await access();
    await request('auth/devices/others', 'DELETE', {}, 200, editor);
    assert.equal((await list(editor)).length, 1);
    await request('auth/me', 'GET', undefined, 401, third);
    await request('auth/me', 'GET', undefined, 200, separate);
    await request('auth/devices', 'GET', undefined, 401, '');
    const setup = await request('auth/factor', 'POST', { action: 'start', password }, 200, editor);
    assert.ok(setup.secret && setup.challenge);
  });
  await tools('history', 'GET', undefined, 403, editor);
  await tools('notices', 'GET', undefined, 403, editor);
  cookie = await login();
  const other = await login();
  const devices = await tools('devices', 'GET', undefined, 200, cookie, {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/132.0 Safari/537.36 Edg/132.0'
  });
  const active = devices.sessions.find((s) => s.current);
  assert.equal(active.device, 'Edge on Windows');
  assert.equal(devices.sessions.find((s) => !s.current).device, undefined);
  await tools('devices/' + active.id, 'DELETE', undefined, 400);
  // Existing sessions may have just a raw user agent, or no metadata at all.
  await db
    .collection('sessions')
    .updateOne({ _id: active.id }, { $unset: { deviceLabel: 1, started: 1 } });
  const legacy = await tools('devices', 'GET', undefined, 200, cookie, {
    'user-agent': 'Mozilla/5.0 (iPhone) Version/17 Safari/605.1'
  });
  assert.equal(legacy.sessions.find((s) => s.current).device, 'Safari on iPhone');
  assert.equal((await tools('devices')).sessions.find((s) => s.current).device, 'Safari on iPhone');
  const otherId = devices.sessions.find((s) => !s.current).id;
  await db
    .collection('sessions')
    .updateOne({ _id: otherId }, { $set: { device: 'Mozilla/5.0 (Android 14) Firefox/123.0' } });
  assert.equal(
    (await tools('devices')).sessions.find((s) => !s.current).device,
    'Firefox on Android'
  );
  assert.equal(devices.sessions.length, 2);
  await tools('devices/' + devices.sessions.find((s) => !s.current).id, 'DELETE');
  await tools('devices', 'GET', undefined, 401, other);
  const health = await tools('health');
  assert.equal(health.database, true);
  assert.ok(Array.isArray(health.diagnostics.recent));

  await t.test('sessions cannot be reused while an invitation is pending', async () => {
    const account = { email: 'editor@example.org' };
    await accounts.updateOne(account, { $set: { invited: true } });
    await tools('notices', 'GET', undefined, 401, editor);
    await accounts.updateOne(account, { $unset: { invited: 1 } });
  });

  await t.test(
    'drafts lose schedules and clearing an absent window preserves manual maintenance',
    async () => {
      const original = await request('admin/portfolio');
      const draft = {
        ...original.blog[0],
        published: false,
        publishAt: new Date(Date.now() + 60000).toISOString()
      };
      const saved = await request('admin/portfolio', 'PUT', {
        ...original,
        blog: [draft, ...original.blog.slice(1)]
      });
      assert.equal(saved.blog[0].publishAt, undefined);
      const live = await request('admin/portfolio', 'PUT', {
        ...original,
        revision: saved.revision
      });
      const maintenance = (maintenance, revision) =>
        request('admin/portfolio/maintenance', 'PATCH', { maintenance, revision });
      const { revision } = await maintenance(true, live.revision);
      await tools('schedule', 'POST', { revision, window: null });
      await request('portfolio', 'GET', undefined, 503);
      await maintenance(false, revision);
    }
  );

  await t.test('older submissions stay private until explicitly applied or discarded', async () => {
    const live = await request('admin/portfolio');
    const id = randomUUID();
    const proposal = {
      id,
      submitted: new Date().toISOString(),
      author: 'editor@example.org',
      area: 'blog',
      proposed: { ...live, blog: [] }
    };
    await collection.updateOne(
      { _id: 'site' },
      { $set: { ...live, submissions: [proposal] } },
      { upsert: true }
    );
    assert.equal((await request('admin/reviews')).submissions.length, 1);
    assert.equal((await request('portfolio')).blog.length, live.blog.length);
    await request('admin/portfolio', 'PUT', { ...live, blog: [] }, 409);
    const decide = (action, revision, status) =>
      request('admin/reviews', 'POST', { action, revision, id }, status);
    await decide('approve', live.revision + 1, 409);
    await decide('withdraw', live.revision, 200);
    assert.deepEqual((await request('portfolio')).blog, live.blog);
    const current = await request('admin/portfolio');
    await collection.updateOne(
      { _id: 'site' },
      {
        $set: {
          submissions: [
            {
              ...proposal,
              proposed: {
                ...live,
                blog: live.blog.map((item, i) =>
                  i === 0 ? { ...item, title: 'Recovered article' } : item
                )
              }
            }
          ]
        }
      }
    );
    await decide('approve', current.revision, 200);
    assert.equal((await request('portfolio')).blog[0].title, 'Recovered article');
    assert.equal((await request('admin/reviews')).submissions.length, 0);
  });
  await t.test('recovering an older profile preserves newer social link fields', async () => {
    const live = await request('admin/portfolio');
    const proposed = { ...live, name: 'Recovered profile' };
    delete proposed.linkedin;
    delete proposed.socialLinks;
    const id = randomUUID();
    const links = {
      linkedin: 'https://www.linkedin.com/in/example-profile/',
      socialLinks: [{ label: 'Work', url: 'https://example.org/work' }]
    };
    await collection.updateOne(
      { _id: 'site' },
      {
        $set: {
          ...links,
          submissions: [
            {
              id,
              area: 'profile',
              author: 'editor@example.org',
              submitted: new Date().toISOString(),
              proposed
            }
          ]
        }
      }
    );
    await request('admin/reviews', 'POST', { id, revision: live.revision, action: 'approve' });
    const result = await request('admin/portfolio');
    assert.equal(result.name, proposed.name);
    assert.equal(result.linkedin, links.linkedin);
    assert.deepEqual(result.socialLinks, links.socialLinks);
    await request('admin/portfolio', 'PUT', { ...live, revision: result.revision });
  });
  await t.test('public page views share a revision and only send requested entries', async () => {
    const all = await request('portfolio');
    const home = await request('portfolio?view=home');
    assert.equal(home.revision, all.revision);
    for (const view of ['home', 'blog', 'projects']) {
      const page = await request('portfolio?view=' + view + '&format=page');
      const expected = publicPage(all, view, undefined, page.modified);
      assert.deepEqual(page, JSON.parse(JSON.stringify(expected)));
      for (const card of page.items ?? [...page.projects, ...page.blog]) {
        assert.ok(!('content' in card));
      }
    }
    for (const view of ['blog', 'projects']) {
      const other = view === 'blog' ? 'projects' : 'blog';
      const list = await request('portfolio?view=' + view);
      assert.deepEqual(home[view], all[view].slice(0, 3));
      assert.deepEqual(list[view], all[view]);
      assert.deepEqual(list[other], []);
      const last = list[view].at(-1);
      const detail = await request('portfolio?view=' + view + '&slug=' + last.slug);
      assert.deepEqual(detail[view], [last, { ...list[view][0], content: '' }]);
      assert.deepEqual(detail[other], []);
      assert.equal(detail.revision, all.revision);
      assert.deepEqual((await request('portfolio?view=' + view + '&slug=missing-slug'))[view], []);
    }
  });
  await t.test('backups, public visibility, scheduled changes and stale restore', async () => {
    const site = await request('admin/portfolio');
    const [deleted, next, ...rest] = site.blog;
    const future = new Date(Date.now() + 600000).toISOString();
    const scheduled = {
      ...next,
      published: true,
      publishAt: future,
      url: origin + '/blog/missing'
    };
    await request('admin/portfolio', 'PUT', { ...site, blog: [scheduled, ...rest] });
    assert.ok(!(await request('portfolio')).blog.some((e) => e.slug === next.slug));
    const bin = await tools('bin');
    assert.equal(bin.items[0].slug, deleted.slug);
    const version = bin.items[0].id;
    assert.equal((await tools('history/' + version)).site.blog[0].title, deleted.title);
    await tools('history/' + version, 'POST', { revision: bin.revision - 1 }, 409);
    await tools('history/' + version, 'POST', {
      revision: bin.revision,
      section: 'blog',
      slug: deleted.slug
    });
    assert.equal((await request('admin/portfolio')).blog[0].published, false);
    for (const hidden of [deleted, next]) {
      assert.deepEqual((await request('portfolio?view=blog&slug=' + hidden.slug)).blog, []);
    }
    assert.deepEqual((await request('portfolio?view=home')).blog, rest.slice(0, 3));
    const cards = await request('portfolio?view=blog&format=page');
    assert.deepEqual(
      cards.items.map((item) => item.slug),
      rest.map((item) => item.slug)
    );
    const { revision } = await tools('schedule');
    await tools('schedule', 'POST', {
      revision,
      window: { start: future, end: new Date(Date.now() + 800000).toISOString() }
    });
    const past = new Date(Date.now() - 1000).toISOString();
    await collection.updateOne(
      { _id: 'site' },
      { $set: { 'window.start': past, 'blog.1.publishAt': past } }
    );
    // Visibility follows the clock even before the background job persists the transition.
    await request('portfolio', 'GET', undefined, 503);
    const paused = await request('portfolio?view=blog&slug=' + next.slug, 'GET', undefined, 503);
    assert.equal(paused.blog, undefined);
    assert.equal(paused.maintenance, true);
    assert.deepEqual(
      await request('portfolio?view=home&format=page', 'GET', undefined, 503),
      paused
    );
    assert.equal((await request('admin/portfolio')).maintenance, true);
    assert.deepEqual((await tools('schedule')).entries, []);
    await tick();
    await request('portfolio', 'GET', undefined, 503);
    await collection.updateOne({ _id: 'site' }, { $set: { 'window.end': past } });
    assert.equal((await request('portfolio')).maintenance, false);
    assert.equal((await tools('schedule')).window, undefined);
    await tick();
    assert.ok((await request('portfolio')).blog.some((e) => e.slug === next.slug));
    assert.ok((await tools('search')).checks.some((c) => c.result === 'Check destination'));
    assert.ok((await tools('notices')).some((n) => n.event.includes('Portfolio')));
    await tools('history/' + version, 'POST', { revision: (await tools('history')).revision });
    assert.deepEqual((await request('admin/portfolio')).blog, site.blog);
  });

  await t.test(
    'contact replies use the saved address and preserve history only after acceptance',
    async (context) => {
      await request(
        'contact',
        'POST',
        { name: 'Visitor', email: 'reply@example.org', message: 'Please respond' },
        201,
        ''
      );
      const [{ _id: id }] = await tools('inbox');
      const input = {
        id,
        replyId: randomUUID(),
        subject: 'Thanks',
        message: 'Hello <visitor>',
        sandbox: false
      };
      const original = globalThis.fetch;
      const sent = [];
      let accept = false;
      context.mock.method(globalThis, 'fetch', async (url, options) => {
        if (String(url).startsWith('http://127.0.0.1:')) return original(url, options);
        sent.push({ url, body: JSON.parse(options.body) });
        return Response.json({ success: accept }, { status: accept ? 200 : 503 });
      });
      Object.assign(process.env, {
        MAILTRAP_API_TOKEN: 'mock-token',
        MAIL_FROM: 'site@example.org',
        MAILTRAP_INBOX_ID: ''
      });
      await tools('inbox/reply', 'POST', input, 403, editor);
      await tools('inbox/reply', 'POST', { ...input, email: 'another@example.org' }, 400);
      await tools('inbox/reply', 'POST', { ...input, subject: 'line\nbreak' }, 400);
      await tools('inbox/reply', 'POST', { ...input, sandbox: true }, 409);
      assert.equal(sent.length, 0);
      await tools('inbox/reply', 'POST', input, 502);
      assert.equal(sent.length, 1);
      assert.equal((await tools('inbox'))[0].status, 'New');
      accept = true;
      process.env.MAILTRAP_INBOX_ID = '42';
      await tools('inbox/reply', 'POST', { ...input, sandbox: true, replyId: randomUUID() });
      assert.equal((await tools('inbox'))[0].status, 'New');
      assert.match(sent[1].url, /sandbox/);
      process.env.MAILTRAP_INBOX_ID = '';
      await tools('inbox/reply', 'POST', input);
      await tools('inbox/reply', 'POST', input);
      assert.equal(sent.length, 3);
      assert.deepEqual(sent[2].body.to, [{ email: 'reply@example.org' }]);
      assert.match(sent[2].body.html, /Hello &lt;visitor&gt;/);
      const [saved] = await tools('inbox');
      assert.equal(saved.status, 'Read');
      assert.equal(saved.replies.length, 2);
      assert.equal(saved.replies[1].by, email);
      await tools('inbox', 'POST', { id, status: 'Delete' });
      await tools('inbox/reply', 'POST', input, 404);
    }
  );

  await t.test(
    'linked enquiries remain reachable beyond the inbox limit until expiry',
    async () => {
      const inbox = db.collection('inbox');
      const now = Date.now();
      const rows = Array.from({ length: 201 }, (_, i) => ({
        name: 'Visitor',
        email: 'visitor@example.org',
        message: 'Message ' + i,
        status: i === 0 ? 'New' : 'Archived',
        at: new Date(now - 201 + i),
        expires: new Date(now + 60000)
      }));
      const { insertedIds } = await inbox.insertMany(rows);
      const id = String(insertedIds[0]);
      const link = 'inbox?message=' + id;
      try {
        const recent = await tools('inbox');
        assert.equal(recent.length, 200);
        assert.ok(!recent.some(({ _id }) => _id === id));
        assert.ok((await tools('notices')).some((n) => n.id === id));
        assert.ok((await tools(link)).some(({ _id }) => _id === id));
        await tools(link, 'GET', undefined, 403, editor);
        await tools('inbox?message=invalid', 'GET', undefined, 400);
        await inbox.updateOne({ _id: insertedIds[0] }, { $set: { expires: new Date(0) } });
        assert.ok(!(await tools(link)).some(({ _id }) => _id === id));
        assert.ok(!(await tools('notices')).some((n) => n.id === id));
        await tools('inbox', 'POST', { id, status: 'Read' }, 409);
      } finally {
        await inbox.deleteMany({ _id: { $in: Object.values(insertedIds) } });
      }
    }
  );

  await t.test('scheduled checkpoint is readable and idempotent', async () => {
    const { checkpoint } = await import('../dist/services/portfolio-store.js');
    const current = await collection.findOne({ _id: 'site' });
    assert.ok(current);
    await checkpoint();
    await checkpoint();
    const saved = await tools('history/' + current.revision);
    assert.equal(saved.site.revision, current.revision);
    assert.equal(saved.site.name, current.name);
    const revision = current.revision;
    await tools('history/' + revision, 'POST', { revision }, 409);
    await tools(
      'history/' + revision,
      'POST',
      { revision, section: 'blog', slug: current.blog[0].slug },
      409
    );
    assert.equal((await request('admin/portfolio')).revision, revision);
    // A superficially valid but mismatched checkpoint must block replacement.
    const { backups, commit, load } = await import('../dist/services/portfolio-store.js');
    const state = await load();
    await backups.updateOne({ _id: revision }, { $set: { 'site.name': 'Unrelated content' } });
    try {
      state.approved.name = 'Replacement';
      await assert.rejects(commit(state), /Invalid snapshot/);
      assert.equal((await request('admin/portfolio')).name, current.name);
    } finally {
      await backups.updateOne({ _id: revision }, { $set: { 'site.name': current.name } });
    }
  });
  await t.test(
    'expired backups cannot be viewed or restored while awaiting TTL removal',
    async () => {
      const site = await request('admin/portfolio');
      const backups = db.collection('portfolio_backups');
      await backups.insertOne({ _id: 999, at: new Date(), expires: new Date(0), site });
      assert.ok(!(await tools('history')).snapshots.some((s) => s.id === 999));
      await tools('history/999', 'GET', undefined, 404);
      await tools('history/999', 'POST', { revision: site.revision }, 404);
      await backups.deleteOne({ _id: 999 });
    }
  );

  await t.test('inbox, screen text and anonymous page counters', async () => {
    await request(
      'contact',
      'POST',
      { name: 'Guest', email: 'guest@example.org', message: 'Please reply' },
      201,
      ''
    );
    const [{ _id: id }] = await tools('inbox');
    const feed = await tools('notices');
    assert.ok(feed.some((n) => n.id === id && n.destination === 'inbox' && !n.read));
    await tools('notices', 'PATCH', { ids: feed.map((n) => n.id) }, 403, editor);
    await tools('notices', 'PATCH', { ids: feed.map((n) => n.id) });
    assert.ok((await tools('notices')).every((n) => n.read));
    await tools('notices', 'GET', undefined, 403, editor);
    const admin = await request(
      'auth/login',
      'POST',
      { email: 'admin@example.org', password },
      200,
      ''
    );
    assert.ok(
      (await tools('notices', 'GET', undefined, 200, admin)).some((n) => n.id === id && !n.read)
    );
    assert.equal((await tools('inbox'))[0].status, 'New');
    await tools('inbox', 'POST', { id, status: 'Read' });
    assert.equal((await tools('inbox'))[0].status, 'Read');
    await tools('inbox', 'POST', { id, status: 'Delete' });
    assert.deepEqual(await tools('inbox'), []);
    assert.ok(!(await tools('notices')).some((n) => n.id === id));
    const text = { title: 'Custom', description: 'Message' };
    await tools('screens', 'PUT', { missing: text, error: text, maintenance: text });
    assert.deepEqual((await request('screens')).missing, text);
    assert.deepEqual((await tools('screens')).missing, text);
    await tools('unknown', 'GET', undefined, 404);
    for (const first of [true, false])
      await request('visit', 'POST', { first, path: '/' }, 204, '');
    await request('visit', 'POST', { first: true, path: '/' }, 204, '', { dnt: '1' });
    const day = new Date().toISOString().slice(0, 10);
    await db.collection('visits').insertMany([
      { day, path: '/expired', views: 10, visitors: 5, expires: new Date(0) },
      {
        day: '2999-01-01',
        path: '/future',
        views: 10,
        visitors: 5,
        expires: new Date(Date.now() + 60000)
      }
    ]);
    assert.deepEqual(await tools('analytics'), [{ _id: '/', visitors: 1, views: 2 }]);
  });

  await t.test(
    'profile links persist through legacy writes, hiding and snapshot recovery',
    async () => {
      const address = 'admin/portfolio';
      const initial = await request(address);
      const canonical = 'https://www.linkedin.com/in/updated-name/';
      const socialLinks = [{ label: 'Mastodon', url: 'https://example.net/@person' }];
      const update = {
        ...initial,
        linkedin: 'https://in.linkedin.com/in/updated-name?trk=share#info',
        socialLinks
      };
      for (const linkedin of [
        'javascript:alert(1)',
        'https://www.linkedin.com.example.net/in/name/',
        'https://linkedin.com/login',
        'https://linkedin.com/in/invalid slug',
        'https://linkedin.com/in/' + 'a'.repeat(2020),
        'https://user@linkedin.com/in/name/'
      ])
        await request(address, 'PUT', { ...initial, linkedin }, 400);
      await request(
        address,
        'PUT',
        { ...initial, socialLinks: [{ label: 'Test', url: 'javascript:alert(1)' }] },
        400
      );
      await request(
        address,
        'PUT',
        { ...initial, socialLinks: Array(7).fill(socialLinks[0]) },
        400
      );
      await request(address, 'PUT', update, 403, editor);
      const saved = await request(address, 'PUT', update);
      assert.equal(saved.linkedin, canonical);
      assert.deepEqual((await request('portfolio')).socialLinks, socialLinks);
      const checks = (await tools('search')).checks;
      assert.ok(checks.some((c) => c.link === canonical && c.canCheck));
      assert.ok(checks.some((c) => c.link === socialLinks[0].url && !c.canCheck));
      await tools('check', 'POST', { link: socialLinks[0].url }, 400);
      await request(address, 'PUT', initial, 409);
      const older = { ...saved, degree: 'Updated' };
      delete older.linkedin;
      delete older.socialLinks;
      const newer = await request(address, 'PUT', older);
      assert.equal(newer.linkedin, canonical);
      assert.deepEqual(newer.socialLinks, socialLinks);
      const hidden = await request(address, 'PUT', { ...newer, linkedin: '', socialLinks: [] });
      assert.equal((await request('portfolio')).linkedin, '');
      assert.ok(!(await tools('search')).checks.some((c) => c.link === canonical));
      await tools('history/' + newer.revision, 'POST', { revision: hidden.revision });
      assert.equal((await request('portfolio')).linkedin, canonical);
      const current = await request(address);
      await request(address, 'PUT', { ...initial, revision: current.revision });
    }
  );

  await t.test('search status and link checks without external traffic', async (context) => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    process.env.GOOGLE_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' });
    process.env.GOOGLE_CLIENT_EMAIL = 'test@example.org';
    process.env.GOOGLE_SITE_PROPERTY = 'sc-domain:example.org';
    const original = globalThis.fetch;
    context.mock.method(globalThis, 'fetch', async (url, options) => {
      if (String(url).startsWith('http://127.0.0.1:')) return original(url, options);
      if (String(url) === 'https://oauth2.googleapis.com/token')
        return Response.json({ access_token: 'test' });
      if (String(url).startsWith('https://searchconsole.googleapis.com/')) {
        assert.deepEqual(JSON.parse(options.body), {
          inspectionUrl: origin + '/blog',
          siteUrl: 'sc-domain:example.org'
        });
        return Response.json({
          inspectionResult: { indexStatusResult: { coverageState: 'Indexed' } }
        });
      }
      if (new URL(url).hostname === 'www.linkedin.com') {
        assert.equal(options.method, 'HEAD');
        assert.equal(options.redirect, 'manual');
        return new Response(null, { status: 200 });
      }
      assert.equal(new URL(url).hostname, 'github.com');
      assert.equal(options.redirect, 'manual');
      return new Response(null, { status: 404 });
    });
    const report = await tools('search');
    assert.equal(report.configured, true);
    const linkedin = (await request('portfolio')).linkedin;
    assert.equal((await tools('check', 'POST', { link: linkedin })).result, 'Found');
    assert.equal((await tools('inspect', 'POST', { path: '/blog' })).result, 'Indexed');
    const link = report.checks.find(
      (item) => item.canCheck && item.link.startsWith('https://github.com/')
    ).link;
    assert.equal((await tools('check', 'POST', { link })).result, 'Broken · 404');
    await tools('check', 'POST', { link: origin }, 400);
  });

  await t.test('TOTP enrollment, revocation and replay protection', async () => {
    assert.equal(totp(Buffer.from('12345678901234567890'), 1), '287082');
    const { challenge, secret } = await tools('factor', 'POST', { action: 'start', password });
    const bits = [...secret]
      .map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'))
      .join('');
    const key = Buffer.from(bits.match(/.{8}/g).map((chunk) => parseInt(chunk, 2)));
    const code = totp(key, Math.floor(Date.now() / 30000));
    const { recovery } = await tools('factor', 'POST', {
      action: 'enable',
      challenge,
      password,
      code
    });
    await tools('health', 'GET', undefined, 401);
    assert.equal((await login(undefined, 401)).factorRequired, true);
    await login(code, 401);
    cookie = await login(recovery[0]);
    await login(recovery[0], 401);
    assert.equal((await tools('devices')).recoveryRemaining, 5);
    const change = { current: password, password: randomUUID() };
    const denied = await request('auth/password', 'POST', change, 403);
    assert.equal(denied.factorRequired, true);
    await request('auth/password', 'POST', { ...change, factor: recovery[0] }, 403);
    const replace = { action: 'regenerate', password };
    await tools('factor', 'POST', { ...replace, code: recovery[1] }, 400);
    // The service permits one step of clock skew, so we can advance without sleeping.
    const fresh = totp(key, Math.floor(Date.now() / 30000) + 1);
    await tools('factor', 'POST', { ...replace, password: randomUUID(), code: fresh }, 403);
    await accounts.updateOne(
      { email },
      { $set: { reset: 'old', until: new Date(Date.now() + 60000) } }
    );
    const { recovery: next } = await tools('factor', 'POST', { ...replace, code: fresh });
    assert.equal(next.length, 6);
    assert.equal((await accounts.findOne({ email })).reset, undefined);
    await tools('devices', 'GET', undefined, 401);
    await login(recovery[1], 401);
    cookie = await login(next[0]);
    await tools('factor', 'POST', { ...replace, code: fresh }, 409);
    await request('auth/password', 'POST', { ...change, factor: next[1] });
    await tools('devices', 'GET', undefined, 401);
    const signInAgain = (factor, status = 200) =>
      request('auth/login', 'POST', { email, password: change.password, factor }, status, '');
    await signInAgain(next[1], 401);
    cookie = await signInAgain(next[2]);
    assert.equal((await request('auth/devices')).recoveryRemaining, 3);
    const disable = { action: 'disable', password: change.password, code: next[3] };
    // Simulate a competing version change between verification and the write.
    const update = accounts.updateOne.bind(accounts);
    const conflict = t.mock.method(accounts, 'updateOne', (filter, changes, ...args) =>
      changes.$unset?.factor ? { matchedCount: 0 } : update(filter, changes, ...args)
    );
    try {
      await tools('factor', 'POST', disable, 409);
    } finally {
      conflict.mock.restore();
    }
    assert.equal((await request('auth/devices')).recoveryRemaining, 3);
    await tools('factor', 'POST', disable);
    cookie = await signInAgain();
    const logs = await tools('activity');
    assert.ok(logs.some((row) => row.event.includes('enable')));
    for (const value of [password, change.password, secret, challenge, ...recovery, ...next])
      assert.ok(!JSON.stringify(logs).includes(value));
  });
});
