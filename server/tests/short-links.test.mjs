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
  MONGODB_URI: 'mongodb://127.0.0.1:27017/short_test_' + randomUUID().replaceAll('-', '')
});
const { app } = await import('../dist/app.js');
const { db, connect, client } = await import('../dist/config/database.js');

test('URL shortener', async (t) => {
  await connect();
  await t.test(
    'Shortener project migration preserves admin changes and does not re-add deletions',
    async () => {
      const { initial } = await import('../dist/shared/portfolio-defaults.js');
      const { seedShortener } = await import('../dist/services/seed-projects.js');
      const { load, commit, collection, backups } =
        await import('../dist/services/portfolio-store.js');
      const { shortenerEntry } = await import('../dist/shared/shortener-project.js');
      const other = { ...initial.projects[2], title: 'Editor changes' };
      await collection.insertOne({ _id: 'site', ...initial, projects: [other], revision: 12 });
      await seedShortener();
      await seedShortener();
      const state = await load();
      assert.deepEqual(state.approved.projects, [shortenerEntry, other]);
      assert.equal(state.approved.revision, 13);
      assert.deepEqual((await backups.findOne({ _id: 12 })).site.projects, [other]);
      state.approved.projects.shift();
      assert.ok(await commit(state));
      await seedShortener();
      assert.deepEqual((await load()).approved.projects, [other]);
      const draft = {
        ...shortenerEntry,
        published: false,
        title: 'Private draft',
        slug: 'custom-link'
      };
      await collection.updateOne(
        { _id: 'site' },
        { $unset: { shortenerSeeded: 1 }, $set: { projects: [draft] } }
      );
      await seedShortener();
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
  const post = (path, data, cookie = '') =>
    fetch(api + 'short-links/' + path, {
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
    const session = await fetch(api + 'auth/tool-session', { headers: { cookie } });
    assert.deepEqual(await session.json(), { name: 'Member', id: digest('qr:' + owner) });
    return { cookie, member: digest('qr:' + owner) };
  };
  assert.equal(await (await fetch(api + 'auth/tool-session')).json(), null);
  const { cookie, member } = await login('artist@example.org');
  const other = await login('second@example.org');
  const destination = 'https://example.com/docs?section=one#setup';
  const get = (path, method = 'GET') => fetch(api + 'short-links/' + path, { method });
  const create = { member, destination, slug: 'docs-guide', expires: null, limit: 2 };
  const links = db.collection('short_links');
  await t.test('redirect modes only spend a click on the final versioned redirect', async () => {
    const slug = 'review-first';
    const config = { ...create, slug, redirect: 'countdown', limit: 1 };
    assert.equal((await post('guest', { destination, redirect: 'confirm' })).status, 400);
    assert.equal((await post('create', { ...config, redirect: 'unexpected' }, cookie)).status, 400);
    assert.equal((await post('create', config, cookie)).status, 201);
    const open = () => get('go/' + slug);
    for (const path of ['go/', 'preview/']) {
      assert.deepEqual(await (await get(path + slug)).json(), {
        destination,
        version: 1,
        redirect: 'countdown'
      });
    }
    const change = await post(
      'update',
      { slug, action: 'edit', version: 1, redirect: 'confirm', destination },
      cookie
    );
    assert.equal((await change.json()).clicks, 0);
    assert.equal((await get('go/' + slug + '?version=1')).status, 409);
    assert.equal((await (await open()).json()).redirect, 'confirm');
    assert.deepEqual(await (await get('go/' + slug + '?version=2')).json(), {
      destination,
      version: 2
    });
    assert.equal((await open()).status, 410);
    const old = await post('create', { ...create, slug: 'before-migration' }, cookie);
    assert.equal(old.status, 201);
    await links.updateOne({ _id: 'before-migration' }, { $unset: { redirect: 1 } });
    assert.deepEqual(await (await get('go/before-migration')).json(), { destination, version: 1 });
  });
  await t.test('only public HTTPS destinations, no credentials or recursive links', async () => {
    const { normalizeDestination } = await import('../dist/shared/short-links.js');
    for (const invalid of [
      'javascript:alert(1)',
      'data:text/plain,hello',
      '//example.com',
      'http://example.com',
      'localhost',
      'https://user:p@example.com/',
      'https://@example.com',
      'https:///example.com',
      'https://127.0.0.1',
      'https://example.com:3000',
      'example.org/url-shortener/name',
      'https://www.shefin.dev/%75rl-shortener/name',
      'https://shefin.dev/qr/open/token'
    ]) {
      assert.equal(normalizeDestination(invalid, origin), null, invalid);
    }
    assert.equal(normalizeDestination('example.com/docs?section=one#setup'), destination);
    assert.equal((await post('guest', { destination: 'javascript:alert(1)' })).status, 400);
    assert.equal((await post('guest', create)).status, 400);
    assert.equal((await post('create', create)).status, 401);
    assert.equal((await post('create', create, other.cookie)).status, 409);
    assert.equal(
      (await post('create', { ...create, expires: new Date(0).toISOString() }, cookie)).status,
      400
    );
    assert.equal((await post('create', { ...create, slug: 'my/link' }, cookie)).status, 400);
  });
  await t.test(
    'guest links expire after seven days and only the creation key can remove them',
    async () => {
      const { clearGuestLinks } = await import('../dist/controllers/short-links.js');
      const { link, key } = await (await post('guest', { destination })).json();
      const { slug } = link;
      assert.match(slug, /^[a-f0-9]{12}$/);
      assert.equal(Date.parse(link.expires) - Date.parse(link.created), 7 * 86400000);
      assert.deepEqual(await (await get('preview/' + slug)).json(), { destination, version: 1 });
      assert.equal((await post('remove-guest', { slug, key: member })).status, 404);
      assert.equal((await post('remove-guest', { slug, key })).status, 204);
      assert.equal((await get('go/' + slug)).status, 410);
      const second = await (await post('guest', { destination })).json();
      const filter = { _id: second.link.slug };
      await links.updateOne(filter, { $set: { expires: new Date(0) } });
      assert.equal((await get('go/' + second.link.slug)).status, 410);
      await clearGuestLinks();
      assert.deepEqual(await links.findOne(filter), { ...filter, removed: true });
    }
  );
  await t.test(
    'slug uniqueness, owner isolation, edits, pause and atomic click limits',
    async () => {
      const { slug } = create;
      const responses = await Promise.all([
        post('create', create, cookie),
        post('create', { ...create, slug: slug.toUpperCase() }, cookie)
      ]);
      assert.deepEqual(responses.map((r) => r.status).toSorted(), [201, 409]);
      const available = async () =>
        (await fetch(api + 'short-links/available?slug=' + slug, { headers: { cookie } })).json();
      assert.deepEqual(await available(), { available: false });
      const mine = async (user = cookie, id = member) =>
        (await post('mine', { member: id, search: 'docs', page: 0 }, user)).json();
      assert.deepEqual(await mine(other.cookie, other.member), { items: [], more: false });
      const update = (action, version, data = {}, user = cookie) =>
        post('update', { slug, version, action, ...data }, user);
      assert.equal((await update('delete', 1, {}, other.cookie)).status, 409);
      assert.equal((await update('pause', 1, { paused: true })).status, 200);
      assert.equal((await get('go/' + slug)).status, 423);
      assert.equal((await update('delete', 1)).status, 409);
      const target = 'https://example.net/setup';
      assert.equal((await update('edit', 2, { destination: target })).status, 200);
      assert.equal((await update('pause', 3, { paused: false })).status, 200);
      assert.deepEqual(await (await get('preview/' + slug)).json(), {
        destination: target,
        version: 4
      });
      assert.equal((await get('go/' + slug + '?version=1')).status, 409);
      assert.equal((await get('go/' + slug, 'HEAD')).status, 200);
      assert.equal((await mine()).items[0].clicks, 0);
      const opens = await Promise.all(
        Array.from({ length: 8 }, () => get('go/' + slug + '?version=4'))
      );
      assert.deepEqual(
        opens.map((res) => res.status).toSorted(),
        [200, 200, 410, 410, 410, 410, 410, 410]
      );
      assert.equal((await mine()).items[0].clicks, 2);
      assert.equal((await update('delete', 4)).status, 204);
      assert.equal((await post('create', create, cookie)).status, 409);
      assert.deepEqual(await mine(), { items: [], more: false });
    }
  );
});
