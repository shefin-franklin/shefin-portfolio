import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';

const email = 'artist@example.org';
const origin = 'https://example.org';
Object.assign(process.env, {
  NODE_ENV: 'test',
  APP_ORIGIN: origin,
  ADMIN_EMAILS: email,
  JWT_SECRET: randomUUID(),
  MONGODB_URI: 'mongodb://127.0.0.1:27017/artwork_' + randomUUID().replaceAll('-', ''),
  CLOUDINARY_CLOUD_NAME: 'test-cloud',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: randomUUID()
});
const { app } = await import('../dist/app.js');
const { accounts, db, connect, client } = await import('../dist/config/database.js');
const { credentials } = await import('../dist/utils/crypto.js');
const { cleanArtwork } = await import('../dist/services/artwork.js');
const { hostedArtwork } = await import('../dist/shared/profile-art.js');
const { removeAccount } = await import('../dist/services/account-removal.js');

test('Cloudinary artwork lifecycle across private profiles, the dashboard and link pages', async (t) => {
  await connect();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  const api = 'http://127.0.0.1:' + server.address().port + '/api/';
  const password = randomUUID();
  const identity = await credentials(password);
  async function login(address) {
    await accounts.insertOne({
      ...identity,
      _id: address,
      email: address,
      owner: randomUUID(),
      name: 'Member',
      emailVerifiedAt: new Date()
    });
    const headers = { origin, 'content-type': 'application/json' };
    const response = await fetch(api + 'auth/login', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: address, password })
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    return async (path, body, status = 200) => {
      const res = await fetch(api + path, {
        method: !body ? 'GET' : path === 'auth/me' ? 'PATCH' : 'PUT',
        headers: { ...headers, cookie },
        body: JSON.stringify(body)
      });
      assert.equal(res.status, status, path + ' returned ' + res.status);
      return res.json();
    };
  }
  const request = await login(email);
  const other = await login('other@example.org');
  const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
  const image = 'data:image/png;base64,' + png.toString('base64');
  const uploads = [];
  const removed = [];
  let offline = false;
  t.mock.method(cloudinary.uploader, 'upload', async (data, opts) => {
    assert.match(data, /^data:image\/webp;base64,UklGR/);
    assert.equal(opts.type, 'authenticated');
    assert.equal(opts.overwrite, false);
    if (offline) throw Error('provider failure');
    uploads.push(opts.public_id);
    return { public_id: opts.public_id, format: 'webp', version: 123 };
  });
  let failDeletion = false;
  t.mock.method(cloudinary.uploader, 'destroy', async (id, opts) => {
    if (failDeletion) {
      failDeletion = false;
      throw Error('Temporary storage outage');
    }
    assert.equal(opts.type, 'authenticated');
    assert.ok(opts.invalidate);
    removed.push(id);
    return { result: 'ok' };
  });
  const collect = async () => {
    await db
      .collection('artwork_assets')
      .updateMany({ checkAt: { $exists: true } }, { $set: { checkAt: new Date(0) } });
    await cleanArtwork();
  };
  const profile = {
    name: 'Artist',
    website: '',
    bio: '',
    revision: (await request('auth/me')).revision
  };
  await request('auth/me', { ...profile, photo: 'data:image/png;base64,iVBORw0KGgoAAA' }, 400);
  await request(
    'auth/me',
    { ...profile, photo: image, banner: 'data:image/png;base64,iVBORw0KGgoAAA' },
    400
  );
  assert.equal(await db.collection('artwork_assets').countDocuments(), 0);
  assert.equal(uploads.length, 0);
  const saved = await request('auth/me', { ...profile, photo: image, banner: image });
  assert.match(saved.photo, hostedArtwork);
  assert.match(saved.banner, hostedArtwork);
  assert.notEqual(saved.banner, saved.photo);
  assert.equal((await accounts.findOne({ _id: email })).personal.photo, saved.photo);
  assert.equal(uploads.length, 2);
  const outsider = await other('auth/me');
  await other('auth/me', { ...profile, revision: outsider.revision, photo: saved.photo }, 400);
  await request('auth/me', { ...profile, ...saved, photo: saved.banner }, 400);
  await request('auth/me', { ...profile, photo: image }, 409);
  assert.equal(uploads.length, 2);
  offline = true;
  const failure = await request('auth/me', { ...profile, ...saved, photo: image }, 503);
  assert.doesNotMatch(JSON.stringify(failure), /provider failure/);
  assert.equal((await request('auth/me')).photo, saved.photo);
  offline = false;
  const updated = await request('auth/me', { ...profile, ...saved, bio: 'Updated' });
  const member = (await request('auth/tool-session')).id;
  const page = {
    handle: 'artist',
    name: 'Artist',
    intro: '',
    photo: saved.photo,
    banner: image,
    palette: 'tide',
    font: 'sans',
    background: 'orbit',
    indexed: false,
    links: []
  };
  const published = await request('bio/me', { member, version: 0, action: 'publish', page });
  assert.match(published.draft.banner, hostedArtwork);
  assert.equal(uploads.length, 3);
  await request('auth/me', { ...profile, revision: updated.revision, photo: '', banner: '' });
  await request('bio/me', {
    member,
    version: published.version,
    action: 'draft',
    page: { ...page, photo: '', banner: '' }
  });
  await collect();
  assert.equal((await request('bio/page/artist')).photo, saved.photo);
  assert.ok(removed.some((id) => saved.banner.includes(id)));
  assert.ok(!removed.some((id) => saved.photo.includes(id) || published.draft.banner.includes(id)));
  const settings = {
    name: 'Artist',
    username: 'artist',
    email,
    website: '',
    bio: '',
    photo: image
  };
  const dashboard = await request('state/profile', settings);
  assert.match(dashboard.photo, hostedArtwork);
  await request('state/profile', dashboard);
  assert.equal(uploads.length, 4);
  await collect();
  assert.ok(!removed.some((id) => dashboard.photo.includes(id)));
  await removeAccount(await accounts.findOne({ _id: email }));
  failDeletion = true;
  await collect();
  assert.equal(await db.collection('artwork_assets').countDocuments(), 1);
  await collect();
  assert.ok(uploads.every((id) => removed.includes(id)));
  assert.equal(await db.collection('artwork_assets').countDocuments(), 0);
});
