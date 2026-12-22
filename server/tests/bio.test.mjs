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
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bio_test_' + randomUUID().replaceAll('-', '')
});
const { app } = await import('../dist/app.js');
const { db, connect, client } = await import('../dist/config/database.js');
test('generated marks follow the site alphabet and never include the full name', async () => {
  const { defaultLogo, artworkFields } = await import('../dist/shared/profile-art.js');
  for (const [name, expected] of [
    ['Shefin Franklin', 'brand'],
    ['  ✨ éva', 'E'],
    ['Mira Lee', 'M'],
    ['7th Street', '7'],
    ['李明', '李'],
    ['🌕', 'bloom']
  ]) {
    assert.equal(defaultLogo(name), expected);
    assert.equal(artworkFields.logo.parse(expected), expected);
  }
  for (const invalid of ['Alex', 'AA', '<svg>', ' ', '💡'])
    assert.equal(artworkFields.logo.safeParse(invalid).success, false);
});

test('Link page lifecycle', async (t) => {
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
      method: !body ? 'GET' : path === 'bio/me' ? 'PUT' : 'POST',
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
    const save = (version, action, page) =>
      request('bio/me', { member, version, action, page }, cookie);
    return { cookie, member, owner, save };
  }
  const user = await login('artist@example.org');
  const other = await login('visitor@example.org');
  const admin = await login('owner@example.org');
  const link = {
    id: randomUUID(),
    label: 'Work',
    url: 'example.org',
    enabled: true,
    start: null,
    end: null
  };
  const future = {
    ...link,
    id: randomUUID(),
    url: 'https://future.example.org',
    start: new Date(Date.now() + 600000).toISOString()
  };
  const page = {
    handle: 'mira',
    name: 'Mira',
    intro: 'Artist',
    palette: 'tide',
    font: 'sans',
    background: 'orbit',
    logo: 'M',
    logoColor: '#225544',
    photo: '',
    indexed: false,
    links: [
      link,
      future,
      { ...link, id: randomUUID(), enabled: false },
      { ...link, id: randomUUID(), end: new Date(0).toISOString() }
    ]
  };
  const lookup = (actor, handle) =>
    request('bio/username?member=' + actor.member + '&handle=' + handle, undefined, actor.cookie);
  const rename = (actor, version, handle) =>
    request('bio/me', { action: 'rename', member: actor.member, version, handle }, actor.cookie);
  const publicPath = 'bio/page/mira';
  const read = () => request(publicPath);
  const mine = () => request('bio/me?member=' + user.member, undefined, user.cookie);
  await t.test(
    'availability is authenticated, scoped, and a name can exist before a page',
    async () => {
      assert.equal((await request('bio/username?handle=mira')).status, 401);
      assert.equal((await lookup(user, 'bad--name')).status, 400);
      assert.equal((await (await lookup(user, 'admin')).json()).status, 'reserved');
      assert.equal((await (await lookup(admin, 'builder')).json()).status, 'reserved');
      assert.equal((await (await lookup(admin, 'shefin')).json()).status, 'available');
      assert.equal((await rename(admin, 0, 'shefin')).status, 200);
      assert.equal((await request('bio/page/shefin')).status, 404);
      assert.equal((await (await lookup(admin, 'shefin')).json()).status, 'current');
      assert.equal((await rename(user, 0, 'shefin')).status, 400);
      const one = await login('one@example.org'),
        two = await login('two@example.org');
      const results = await Promise.all([
        rename(one, 0, 'first-name'),
        rename(two, 0, 'first-name')
      ]);
      assert.deepEqual(results.map((r) => r.status).toSorted(), [200, 409]);
      assert.equal((await (await lookup(user, 'first-name')).json()).status, 'taken');
    }
  );
  await t.test('migration protects legacy names and preserves existing aliases', async () => {
    const pages = db.collection('bio_pages');
    await pages.insertMany([
      { _id: 'former', handle: 'retired', removed: true },
      { _id: 'another', handle: 'present', handles: ['original', 'present'], version: 3 }
    ]);
    await connect();
    assert.equal((await (await lookup(user, 'retired')).json()).status, 'taken');
    assert.equal((await (await lookup(user, 'original')).json()).status, 'taken');
    assert.equal((await rename(user, 0, 'retired')).status, 409);
    assert.equal((await request('bio/page/retired')).status, 404);
  });
  await t.test('private drafts and safe links', async () => {
    assert.equal((await request('bio/me')).status, 401);
    assert.equal(
      (await request('bio/me?member=' + other.member, undefined, user.cookie)).status,
      409
    );
    assert.equal((await user.save(0, 'publish', { ...page, handle: 'admin' })).status, 400);
    for (const bad of [
      { url: 'http://example.org' },
      { url: 'javascript:alert(1)' },
      { url: 'https://127.0.0.1' },
      { start: future.start, end: new Date(0).toISOString() }
    ])
      assert.equal(
        (await user.save(0, 'draft', { ...page, links: [{ ...link, ...bad }] })).status,
        400
      );
    const { bioSchema } = await import('../dist/shared/bio.js');
    for (const banner of ['https://example.org/banner.png', 'data:image/svg+xml;base64,AAAA']) {
      assert.equal(bioSchema.safeParse({ ...page, banner }).success, false);
    }
    assert.equal((await user.save(0, 'draft', page)).status, 200);
    assert.equal((await other.save(0, 'draft', page)).status, 200);
    assert.equal((await read()).status, 404);
    assert.equal((await user.save(0, 'publish', page)).status, 409);
  });
  await t.test('only published, currently visible links leave the server', async () => {
    assert.equal((await user.save(1, 'publish', page)).status, 200);
    assert.equal((await other.save(1, 'publish', page)).status, 409);
    assert.equal((await user.save(2, 'draft', { ...page, handle: 'different' })).status, 409);
    const draft = {
      ...page,
      name: 'Draft name',
      logoColor: '#ffeedd',
      logo: 'bloom',
      background: 'gradient'
    };
    assert.equal((await user.save(2, 'draft', draft)).status, 200);
    const live = await (await read()).json();
    assert.equal(live.name, 'Mira');
    assert.equal(live.logo, 'M');
    assert.equal(live.logoColor, '#225544');
    assert.equal(live.background, 'orbit');
    assert.equal(live.revision, 2);
    assert.deepEqual(live.links, [{ id: link.id, label: link.label, url: 'https://example.org/' }]);
    assert.ok(live.refreshAfterMs > 0);
    assert.equal(live.owner, undefined);
    const event = (payload) =>
      request(publicPath + '/events', { revision: live.revision, ...payload });
    assert.equal((await event({ link: future.id })).status, 404);
    assert.equal((await event({ revision: 1 })).status, 404);
    assert.equal((await event({})).status, 204);
    assert.equal((await event({ link: link.id })).status, 204);
    const data = await (await mine()).json();
    assert.equal(data.views, 1);
    assert.deepEqual(data.clicks, { [link.id]: 1 });
    assert.equal(data.draft.name, 'Draft name');
  });
  await t.test('reports require admin review and hidden pages cannot be republished', async () => {
    const review = 'admin/tools/bios';
    assert.equal(
      (await request(publicPath + '/report', { revision: 2, reason: 'Spam' })).status,
      204
    );
    assert.equal((await request(review, undefined, user.cookie)).status, 403);
    const rows = await (await request(review, undefined, admin.cookie)).json();
    assert.deepEqual(rows, [
      {
        handle: 'mira',
        name: 'Mira',
        published: true,
        version: 3,
        reason: 'Spam',
        reports: 1,
        blocked: false
      }
    ]);
    const act = (version, reports, action) =>
      request(review, { handle: 'mira', version, reports, action }, admin.cookie);
    assert.equal((await act(3, 0, 'hide')).status, 409);
    assert.equal((await act(3, 1, 'hide')).status, 200);
    assert.equal((await read()).status, 404);
    assert.equal((await user.save(4, 'publish', page)).status, 403);
    assert.equal((await rename(user, 4, 'new-name')).status, 403);
    assert.equal((await act(4, 0, 'restore')).status, 200);
    assert.equal((await read()).status, 200);
    assert.equal((await user.save(5, 'unpublish')).status, 200);
    assert.equal((await read()).status, 404);
    assert.equal((await user.save(6, 'publish', page)).status, 200);
  });
  await t.test('renaming preserves old links, click totals and private changes', async () => {
    assert.equal((await user.save(7, 'draft', { ...page, name: 'Still private' })).status, 200);
    assert.equal((await rename(user, 7, 'old-version')).status, 409);
    assert.equal((await rename(user, 8, 'artist-mira')).status, 200);
    const old = await (await read()).json();
    assert.equal(old.handle, 'artist-mira');
    assert.equal(old.name, 'Mira');
    assert.equal(old.revision, 9);
    assert.deepEqual((await (await request('bio/page/artist-mira')).json()).links, old.links);
    assert.equal((await rename(other, 1, 'mira')).status, 409);
    const data = await (await mine()).json();
    assert.equal(data.draft.name, 'Still private');
    assert.equal(data.draft.handle, 'artist-mira');
    assert.equal(data.clicks[link.id], 1);
    assert.equal((await user.save(9, 'unpublish')).status, 200);
    assert.equal((await read()).status, 404);
    assert.equal((await request('bio/page/artist-mira')).status, 404);
    assert.equal((await user.save(10, 'publish', page)).status, 200);
    assert.equal((await (await request('bio/page/artist-mira')).json()).handle, 'mira');
  });
  await t.test(
    'suspension and account removal disable the URL without allowing reassignment',
    async () => {
      await db
        .collection('accounts')
        .updateOne({ owner: user.owner }, { $set: { suspended: true } });
      assert.equal((await read()).status, 404);
      const { removeBio } = await import('../dist/services/bio.js');
      await removeBio(user.owner);
      assert.deepEqual(await db.collection('bio_pages').findOne({ handle: 'mira' }), {
        _id: user.owner,
        handle: 'mira',
        handles: ['mira', 'artist-mira'],
        removed: true
      });
      assert.equal((await rename(other, 1, 'artist-mira')).status, 409);
      assert.equal((await other.save(1, 'publish', page)).status, 409);
    }
  );
});
