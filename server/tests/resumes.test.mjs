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
  MONGODB_URI: 'mongodb://127.0.0.1:27017/resumes_' + randomUUID().replaceAll('-', ''),
  CLOUDINARY_CLOUD_NAME: 'test-cloud',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: randomUUID()
});
const { app } = await import('../dist/app.js');
const { accounts, db, connect, client } = await import('../dist/config/database.js');
const { credentials } = await import('../dist/utils/crypto.js');
const { cleanArtwork } = await import('../dist/services/artwork.js');
const { removeAccount } = await import('../dist/services/account-removal.js');

test('Resume snapshots require ownership, protect edits, and expire on revocation or account removal', async (t) => {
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
    return async (path, body, status = 200, method = body ? 'PUT' : 'GET') => {
      const res = await fetch(api + path, {
        method,
        headers: { ...headers, cookie },
        body: JSON.stringify(body)
      });
      assert.equal(res.status, status, path + ' returned ' + res.status);
      if (status !== 204) return res.json();
    };
  }
  const request = await login(email);
  const other = await login('other@example.org');
  const member = (await request('auth/tool-session')).id;
  const otherId = (await other('auth/tool-session')).id;
  const path = 'resumes/mine';
  const data = {
    member,
    revision: null,
    resume: {
      version: 1,
      template: 'Classic',
      accent: 'Ocean',
      name: 'A Smith',
      role: 'Engineer',
      email: '',
      phone: '',
      website: '',
      location: '',
      linkedin: '',
      github: '',
      photo: '',
      summary: 'Open source contributor',
      sections: []
    }
  };
  assert.equal((await fetch(api + path)).status, 401);
  assert.equal(await request(path + '?member=' + member), null);
  await request(path, { ...data, resume: { ...data.resume, job: 'private' } }, 400);
  await request(path, { ...data, resume: { ...data.resume, website: 'javascript:alert(1)' } }, 400);
  await request(
    path,
    {
      ...data,
      resume: {
        ...data.resume,
        photo:
          'https://res.cloudinary.com/test-cloud/image/authenticated/s--' +
          'a'.repeat(32) +
          '--/v12/portfolio/' +
          'b'.repeat(64) +
          '/photo/' +
          'c'.repeat(64) +
          '.webp'
      }
    },
    400
  );
  await other(path, data, 409);
  const first = await request(path, data);
  const url = api + 'resumes/view/' + first.id;
  const publicRes = await fetch(url);
  assert.match(publicRes.headers.get('cache-control'), /no-store/);
  assert.match(publicRes.headers.get('x-robots-tag'), /noindex/);
  assert.deepEqual(await publicRes.json(), data.resume);
  assert.deepEqual(await request(path + '?member=' + member), first);
  assert.equal(await other(path + '?member=' + otherId), null);
  await other(path, { member: otherId, revision: first.revision }, 409, 'DELETE');
  await request(path, data, 409);
  const changed = await request(path, {
    ...data,
    revision: first.revision,
    resume: { ...data.resume, role: 'Writer' }
  });
  assert.equal(changed.id, first.id);
  assert.notEqual(changed.revision, first.revision);
  assert.equal((await (await fetch(url)).json()).role, 'Writer');
  await request(path, { member, revision: first.revision }, 409, 'DELETE');
  await request(path, { member, revision: changed.revision }, 204, 'DELETE');
  assert.equal((await fetch(url)).status, 404);
  const upload = t.mock.method(cloudinary.uploader, 'upload', async (_image, opts) => ({
    public_id: opts.public_id,
    format: 'webp',
    version: 1
  }));
  const destroy = t.mock.method(cloudinary.uploader, 'destroy', async () => ({ result: 'ok' }));
  const collect = async () => {
    await db
      .collection('artwork_assets')
      .updateMany({ checkAt: { $exists: true } }, { $set: { checkAt: new Date(0) } });
    await cleanArtwork();
  };
  const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: 'blue' } })
    .png()
    .toBuffer();
  const resume = { ...data.resume, photo: 'data:image/png;base64,' + png.toString('base64') };
  const next = await request(path, { ...data, resume });
  assert.match(next.resume.photo, /^https:\/\/res\.cloudinary\.com\//);
  await collect();
  assert.equal(destroy.mock.callCount(), 0);
  const revised = await request(path, {
    member,
    revision: next.revision,
    resume: { ...resume, role: 'Designer' }
  });
  assert.equal(revised.resume.photo, next.resume.photo);
  assert.equal(upload.mock.callCount(), 1);
  assert.equal('photoDigest' in revised, false);
  assert.deepEqual(await request(path + '?member=' + member), revised);
  assert.notEqual(first.id, next.id);
  const newUrl = api + 'resumes/view/' + next.id;
  await accounts.updateOne({ _id: email }, { $set: { suspended: true } });
  assert.equal((await fetch(newUrl)).status, 404);
  await accounts.updateOne({ _id: email }, { $unset: { suspended: 1 } });
  assert.equal((await fetch(newUrl)).status, 200);
  await removeAccount(await accounts.findOne({ _id: email }));
  assert.equal((await fetch(newUrl)).status, 404);
  await collect();
  assert.equal(destroy.mock.callCount(), 1);
  assert.equal(await db.collection('resumes').countDocuments(), 0);
});
