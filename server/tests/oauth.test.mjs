import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';

const cookie = (res, key) =>
  res.headers
    .getSetCookie()
    .find((value) => value.startsWith(key + '='))
    ?.split(';')[0];
const origin = 'https://example.org';
Object.assign(process.env, {
  NODE_ENV: 'test',
  APP_ORIGIN: origin,
  ADMIN_EMAILS: 'owner@example.org',
  JWT_SECRET: randomUUID(),
  GOOGLE_CLIENT_ID: 'google-test',
  GOOGLE_CLIENT_SECRET: randomUUID(),
  GITHUB_CLIENT_ID: 'github-test',
  GITHUB_CLIENT_SECRET: randomUUID(),
  MONGODB_URI: 'mongodb://127.0.0.1:27017/oauth_' + randomUUID().replaceAll('-', '')
});
const { app } = await import('../dist/app.js');
const { accounts, connect, db, client } = await import('../dist/config/database.js');
const { credentials, digest } = await import('../dist/utils/crypto.js');

test('social sign-in uses verified identities, scoped state and normal account sessions', async (t) => {
  await connect();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const api = 'http://127.0.0.1:' + server.address().port + '/api/';
  const local = globalThis.fetch;
  t.after(async () => {
    globalThis.fetch = local;
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  let challenge;
  let verified = true;
  let googleEmail = 'new@example.org';
  const githubEmail = 'linked@example.org';
  const password = randomUUID();
  await accounts.insertOne({
    _id: randomUUID(),
    owner: randomUUID(),
    name: 'Member',
    email: githubEmail,
    setup: { until: new Date(0), email: 'old@example.org', hash: 'expired' },
    ...(await credentials(password))
  });
  globalThis.fetch = async (url, options) => {
    if (
      url === 'https://accounts.google.com/token' ||
      url === 'https://oauth2.googleapis.com/token' ||
      url === 'https://github.com/login/oauth/access_token'
    ) {
      const params = options.body;
      assert.equal(
        createHash('sha256').update(params.get('code_verifier')).digest('base64url'),
        challenge
      );
      assert.equal(params.get('code'), 'test-code');
      return Response.json({ access_token: 'provider-test-token' });
    }
    assert.equal(options.headers.Authorization, 'Bearer provider-test-token');
    if (url === 'https://openidconnect.googleapis.com/v1/userinfo')
      return Response.json({
        email: googleEmail,
        email_verified: verified,
        sub: googleEmail,
        name: 'G User'
      });
    if (url === 'https://api.github.com/user')
      return Response.json({ id: 123, login: 'githubuser' });
    if (url === 'https://api.github.com/user/emails')
      return Response.json([{ primary: true, verified, email: githubEmail }]);
    throw Error('Unexpected request');
  };
  const request = (path, cookie = '', body) =>
    local(api + path, {
      redirect: 'manual',
      headers: {
        cookie,
        origin,
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/json'
      },
      method: body ? 'POST' : 'GET',
      body: JSON.stringify(body)
    });
  const begin = async (provider, next = '/qr', prefix = 'auth') => {
    const response = await request(
      prefix + '/oauth/' + provider + '/start?newsletter=1&next=' + encodeURIComponent(next)
    );
    assert.equal(response.status, 303);
    const url = new URL(response.headers.get('location'));
    const params = url.searchParams;
    assert.equal(params.get('redirect_uri'), origin + '/api/auth/oauth/' + provider + '/callback');
    assert.equal(params.get('code_challenge_method'), 'S256');
    challenge = params.get('code_challenge');
    const path =
      'auth/oauth/' + provider + '/callback?state=' + params.get('state') + '&code=test-code';
    return (browser = cookie(response, 'oauth')) => request(path, browser);
  };
  const google = await begin('google');
  assert.equal((await google('')).headers.get('location'), '/auth/sign-in?social=expired');
  const signed = await google();
  assert.equal(signed.headers.get('location'), '/qr');
  assert.match((await google()).headers.get('location'), /expired/);
  const me = await (await request('auth/me', cookie(signed, 'dashboard'))).json();
  assert.deepEqual(me.providers, ['google']);
  assert.equal(me.socialOnly, true);
  assert.equal(me.logo, 'G');
  assert.equal(me.verified, true);
  assert.equal(me.newsletter, true);
  assert.equal(
    (await (await begin('google', 'https://invalid.example'))()).headers.get('location'),
    '/auth/account'
  );
  for (const path of ['/blog/notes', '/projects?saved=1']) {
    const response = await (await begin('google', path))();
    assert.equal(response.headers.get('location'), path);
  }
  const github = await (await begin('github', '/url-shortener'))();
  assert.equal(github.headers.get('location'), '/auth/social');
  assert.equal(cookie(github, 'dashboard'), undefined);
  const ticket = cookie(github, 'oauth-step');
  const prompt = await (await request('auth/oauth/pending', ticket)).json();
  const { confirmation } = prompt;
  assert.equal(prompt.next, '/url-shortener');
  assert.equal(prompt.provider, 'github');
  assert.ok(prompt.link);
  assert.equal((await request('auth/oauth/finish', ticket, { password })).status, 401);
  assert.equal(
    (await request('auth/oauth/finish', ticket, { confirmation, password: randomUUID() })).status,
    403
  );
  const linked = await request('auth/oauth/finish', ticket, { confirmation, password });
  assert.equal((await linked.json()).next, '/url-shortener');
  assert.equal(
    (await request('auth/oauth/finish', ticket, { confirmation, password })).status,
    401
  );
  const recovery = randomUUID();
  await accounts.updateOne(
    { email: githubEmail },
    { $set: { factor: { recovery: [digest(recovery)], secret: '', last: 0 } } }
  );
  const again = await (await begin('github'))();
  assert.equal(again.headers.get('location'), '/auth/social');
  const second = cookie(again, 'oauth-step');
  const current = await (await request('auth/oauth/pending', second)).json();
  assert.equal(current.factor, true);
  assert.notEqual(current.confirmation, confirmation);
  assert.equal(
    (await request('auth/oauth/finish', second, { confirmation, factor: recovery })).status,
    401
  );
  assert.equal(
    (
      await request('auth/oauth/finish', second, {
        confirmation: current.confirmation,
        factor: 'invalid'
      })
    ).status,
    403
  );
  assert.equal(
    (
      await request('auth/oauth/finish', second, {
        confirmation: current.confirmation,
        factor: recovery
      })
    ).status,
    200
  );
  const secondSession = cookie(linked, 'dashboard');
  const anotherCode = randomUUID();
  await accounts.updateOne(
    { email: githubEmail },
    { $set: { 'factor.recovery': [digest(anotherCode)] } }
  );
  const unlink = await request('auth/oauth/disconnect', secondSession, {
    provider: 'github',
    current: password,
    factor: anotherCode
  });
  assert.equal(unlink.status, 200);
  assert.equal((await request('auth/me', secondSession)).status, 401);
  assert.deepEqual(
    (await (await request('auth/me', cookie(unlink, 'dashboard'))).json()).providers,
    []
  );
  verified = false;
  assert.match((await (await begin('google'))()).headers.get('location'), /social=identity/);
  verified = true;
  googleEmail = 'owner@example.org';
  assert.match((await (await begin('google'))()).headers.get('location'), /social=owner/);
  assert.equal(await accounts.countDocuments(), 2);
  const appId = randomUUID();
  await db
    .collection('applications')
    .insertOne({ _id: appId, owner: randomUUID(), key: 'example', name: 'Example' });
  googleEmail = 'new@example.org';
  const scoped = await (await begin('google', '/qr', 'apps/' + appId + '/auth'))();
  assert.equal(scoped.headers.get('location'), '/apps/' + appId + '/account');
  assert.equal(cookie(scoped, 'dashboard'), undefined);
  assert.ok(cookie(scoped, 'app-' + appId));
  assert.equal(await accounts.countDocuments({ email: googleEmail }), 2);
  assert.ok(!JSON.stringify(await accounts.find().toArray()).includes('provider-test-token'));
});
