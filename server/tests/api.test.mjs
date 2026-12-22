import { credentials, digest } from '../dist/utils/crypto.js';
import { fileURLToPath } from 'node:url';
import { mailtrapConfig, sendReset } from '../dist/services/mailtrap.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { once } from 'node:events';

const setupCode = (message) => message.text.match(/reset#([a-f0-9]{64})/)[1];
test('accounts, private records, preferences and session revocation', async (t) => {
  const uri = 'mongodb://127.0.0.1:27017/test_' + randomUUID().replaceAll('-', '');
  const client = await new MongoClient(uri, { serverSelectionTimeoutMS: 4000 }).connect();
  const existing = client.db().collection('accounts');
  // The test mail provider reports delivery before the API persists the
  // accepted reset. Wait for that write before simulating a click in the email.
  async function waitForReset(code) {
    const reset = digest(code);
    const until = Date.now() + 5000;
    while (Date.now() < until) {
      if (await existing.findOne({ reset }, { projection: { _id: 1 } })) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.fail('The delivered reset was not saved');
  }
  const legacyEmail = 'legacy@example.org';
  const legacyApp = randomUUID();
  const legacyPassword = randomUUID();
  const legacy = {
    name: 'Existing user',
    emailVerifiedAt: new Date(),
    ...(await credentials(legacyPassword))
  };
  await existing.insertMany([
    { ...legacy, _id: legacyEmail, owner: randomUUID() },
    {
      ...legacy,
      _id: legacyApp + ':' + legacyEmail,
      appId: legacyApp,
      owner: randomUUID(),
      version: randomUUID()
    }
  ]);
  // Stub the provider in the child process so the integration test never sends email.
  const mock =
    'data:text/javascript,' +
    encodeURIComponent(`
    globalThis.fetch=async(url,options)=>{
      if (JSON.parse(options.body).to[0].email === 'rejected@example.org')
        return Response.json({success:false},{status:403});
      process.send({url,method:options.method,authorized:options.headers.Authorization==='Bearer test-only',body:JSON.parse(options.body)})
      return Response.json({success:true})
    }
  `);
  const origin = 'https://www.shefin.dev';
  const api = spawn(
    process.execPath,
    ['--import', mock, fileURLToPath(new URL('../dist/index.js', import.meta.url))],
    {
      env: {
        ...process.env,
        PORT: '4098',
        JWT_SECRET: randomUUID(),
        ADMIN_EMAILS: 'alex@example.org, other@example.org',
        MONGODB_URI: uri,
        NODE_ENV: 'test',
        APP_ORIGIN: origin + '/',
        MAIL_FROM: 'support@example.org',
        MAILTRAP_API_TOKEN: 'test-only',
        MAILTRAP_INBOX_ID: ''
      },
      stdio: ['ignore', 'pipe', 'inherit', 'ipc']
    }
  );
  t.after(async () => {
    api.kill();
    await client.db().dropDatabase();
    await client.close();
  });
  await Promise.race([
    once(api.stdout, 'data'),
    once(api, 'exit').then(() => {
      throw Error('API failed to start');
    })
  ]);
  const health = await fetch('http://127.0.0.1:4098/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
  const one = { name: 'Alex Test', email: 'alex@example.org', password: randomUUID() };
  async function request(
    path,
    method = 'GET',
    body,
    cookie = '',
    expected = 200,
    application = 'portfolio'
  ) {
    const res = await fetch('http://127.0.0.1:4098/api/' + path, {
      method,
      headers: {
        origin,
        cookie,
        'X-Application-Id': application,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
    assert.equal(res.status, expected, method + ' ' + path);
    const header = res.headers.get('set-cookie');
    if (header) assert.match(header, /HttpOnly; SameSite=Lax/i);
    return { body: await res.json(), cookie: header?.split(';')[0] };
  }
  assert.equal(await existing.countDocuments({ email: legacyEmail }), 2);
  const previous = await request('auth/login', 'POST', {
    email: legacyEmail,
    password: legacyPassword
  });
  assert.equal(previous.body.email, legacyEmail);
  await request('auth/me', 'GET', undefined, previous.cookie);
  const blocked = await fetch('http://127.0.0.1:4098/api/auth/request-code', {
    method: 'POST',
    headers: { origin: 'https://other.example.org', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: one.email })
  });
  assert.equal(blocked.status, 403);
  assert.doesNotMatch((await blocked.json()).error, /APP_ORIGIN/);
  await request('products', 'GET', undefined, '', 401);
  await request('auth/signup', 'POST', { ...one, password: 'short' }, '', 400);
  async function issue(email, base = 'auth') {
    const [[{ body: message }], response] = await Promise.all([
      once(api, 'message'),
      request(base + '/request-code', 'POST', { email })
    ]);
    assert.equal(response.cookie, undefined);
    assert.deepEqual(response.body, { ok: true });
    assert.deepEqual(message.to, [{ email }]);
    assert.match(message.html, /10 minutes/);
    return message.text.match(/code is ([0-9]{6})/)[1];
  }
  const codes = client.db().collection('signup_codes');
  await request('auth/signup', 'POST', one, '', 400);
  await request('auth/request-code', 'POST', { email: 'rejected@example.org' }, '', 503);
  assert.equal(await codes.findOne({ _id: 'rejected@example.org' }), null);
  const first = await issue(one.email);
  await request('auth/login', 'POST', one, '', 401);
  await request('auth/request-code', 'POST', { email: one.email.toUpperCase() }, '', 429);
  const wrong = first === '000000' ? '111111' : '000000';
  await request('auth/signup', 'POST', { ...one, code: wrong }, '', 400);
  const alice = await request('auth/signup', 'POST', { ...one, code: first });
  assert.ok(
    (await client.db().collection('accounts').findOne({ email: one.email })).emailVerifiedAt
  );
  await request('auth/signup', 'POST', { ...one, code: first }, '', 400);
  const locked = { ...one, email: 'locked@example.org' };
  const original = await issue(locked.email);
  for (let i = 0; i < 5; i++)
    await request(
      'auth/signup',
      'POST',
      { ...locked, code: original === '111111' ? '222222' : '111111' },
      '',
      400
    );
  await request('auth/signup', 'POST', { ...locked, code: original }, '', 400);
  await codes.updateOne({ _id: locked.email }, { $set: { resendAt: new Date(0) } });
  const replacement = await issue(locked.email);
  assert.equal((await codes.findOne({ _id: locked.email })).remaining, 5);
  if (original !== replacement)
    await request('auth/signup', 'POST', { ...locked, code: original }, '', 400);
  await codes.updateOne({ _id: locked.email }, { $set: { expires: new Date(0) } });
  await request('auth/signup', 'POST', { ...locked, code: replacement }, '', 400);
  assert.equal(alice.body.email, one.email);
  const duplicate = await issue(one.email);
  await request(
    'auth/signup',
    'POST',
    { ...one, email: one.email.toUpperCase(), code: duplicate },
    '',
    409
  );
  await request('auth/login', 'POST', { ...one, password: randomUUID() }, '', 401);
  const other = await request('auth/signup', 'POST', {
    ...one,
    code: await issue('other@example.org'),
    email: 'other@example.org'
  });
  const visitor = await request('auth/signup', 'POST', {
    ...one,
    email: 'visitor@example.org',
    code: await issue('visitor@example.org')
  });
  for (const path of [
    'admin/accounts',
    'admin/session',
    'admin/portfolio',
    'overview',
    'state',
    'users',
    'products'
  ]) {
    await request(path, 'GET', undefined, visitor.cookie, 403);
  }
  const edit = 'admin/portfolio';
  await request(edit, 'PUT', {}, visitor.cookie, 403);
  await request(edit, 'PUT', {}, '', 401);
  const site = (await request(edit, 'GET', undefined, alice.cookie)).body;
  for (const entries of [site.projects, site.blog]) {
    assert.equal(entries.length, entries === site.projects ? 12 : 10);
    assert.equal(new Set(entries.map((entry) => entry.slug)).size, entries.length);
    assert.ok(
      entries.every(
        (entry) =>
          entry.published &&
          entry.cover &&
          entry.tags &&
          entry.content.split('\n\n').length >= 4 &&
          entry.url.startsWith('https://github.com/shefin-franklin/shefin-portfolio')
      )
    );
  }
  assert.ok([...site.projects, ...site.blog].every((item) => !item.cover.startsWith('print-')));
  for (const [method, path] of [
    ['POST', 'admin/covers'],
    ['POST', 'admin/covers/upload'],
    ['GET', 'covers/' + randomUUID()],
    ['GET', 'admin/covers/' + randomUUID()]
  ]) {
    const response = await fetch('http://127.0.0.1:4098/api/' + path, {
      method,
      headers: { origin, cookie: alice.cookie, 'Content-Type': 'application/json' }
    });
    assert.equal(response.status, 404);
  }
  const item = site.projects[0];
  await request(edit, 'PUT', { ...site, projects: [item, item] }, alice.cookie, 400);
  await request(edit, 'PUT', { ...site, github: 'javascript:alert(1)' }, alice.cookie, 400);
  await request(edit, 'PUT', { ...site, blog: [{ ...item, slug: 'bad slug' }] }, alice.cookie, 400);
  await request(
    edit,
    'PUT',
    { ...site, projects: [{ ...item, demo: 'javascript:alert(1)' }] },
    alice.cookie,
    400
  );
  await request(
    edit,
    'PUT',
    { ...site, blog: [{ ...item, date: '2026-02-30' }] },
    alice.cookie,
    400
  );
  const post = {
    ...item,
    slug: 'first-post',
    tags: 'Next.js, Design',
    date: '2026-02-14',
    published: false
  };
  for (const since of ['bad', '', '1e2', '0&since=1', '-1']) {
    await request('portfolio/updates?since=' + since, 'GET', undefined, '', 400);
  }
  const portfolioChange = request('portfolio/updates?since=' + site.revision);
  const saved = (await request(edit, 'PUT', { ...site, blog: [post] }, alice.cookie)).body;
  assert.deepEqual((await portfolioChange).body, { revision: saved.revision });
  assert.deepEqual((await request('portfolio')).body.blog, []);
  assert.deepEqual((await request(edit, 'GET', undefined, alice.cookie)).body.blog, [post]);
  await request(edit, 'PUT', site, alice.cookie, 409);
  const mode = edit + '/maintenance';
  const former = { name: 'Former manager', email: 'old@example.org', password: randomUUID() };
  const formerId = randomUUID();
  const requestId = randomUUID();
  await existing.insertOne({
    _id: randomUUID(),
    owner: formerId,
    email: former.email,
    name: former.name,
    emailVerifiedAt: new Date(),
    access: 'Manager',
    reset: 'old',
    until: new Date(Date.now() + 60000),
    accessRequest: { id: requestId, access: 'Admin' },
    ...(await credentials(former.password))
  });
  const loginFormer = () => request('auth/login', 'POST', former);
  const retired = await loginFormer();
  assert.equal(retired.body.teamRole, 'User');
  assert.equal(retired.body.admin, false);
  assert.equal(alice.body.teamRole, 'Owner');
  const rolePath = 'admin/accounts/' + formerId;
  for (const path of [
    'admin/session',
    'admin/team',
    'admin/applications',
    'admin/accounts',
    'admin/reviews',
    'admin/tools/notices',
    'admin/tools/health',
    edit
  ])
    await request(path, 'GET', undefined, retired.cookie, 403);
  await request('admin/demo', 'POST', {}, retired.cookie, 403);
  await request(edit, 'PUT', saved, retired.cookie, 403);
  await request(
    mode,
    'PATCH',
    { maintenance: true, revision: saved.revision },
    retired.cookie,
    403
  );
  const directory = (await request('admin/accounts', 'GET', undefined, alice.cookie)).body.items;
  const old = directory.find((r) => r.id === formerId);
  assert.equal(old.access, 'User');
  assert.equal(old.requestedAccess, undefined);
  const protectedAccount = directory.find((r) => r.email === one.email);
  assert.equal(protectedAccount.access, 'Owner');
  assert.equal(protectedAccount.protected, true);
  const roleEdit = (access, expectedAccess = 'User') => ({
    action: 'edit',
    email: former.email,
    name: former.name,
    access,
    expectedAccess
  });
  await request(
    'admin/reviews',
    'POST',
    { id: requestId, action: 'approve', revision: saved.revision },
    other.cookie,
    409
  );
  await request(rolePath, 'POST', roleEdit('Admin'), retired.cookie, 403);
  for (const removed of [
    'Member',
    'Manager',
    'Owner',
    'Editor',
    'Blog editor',
    'Projects editor',
    'Team lead'
  ])
    await request(rolePath, 'POST', roleEdit(removed), other.cookie, 400);
  await request(rolePath, 'POST', roleEdit('Admin'), other.cookie);
  await request('auth/me', 'GET', undefined, retired.cookie, 401);
  const granted = await loginFormer();
  assert.equal(granted.body.teamRole, 'Admin');
  assert.equal(granted.body.admin, true);
  const adminCookie = granted.cookie;
  const promoted = await existing.findOne({ owner: formerId });
  assert.equal(promoted.reset, undefined);
  assert.equal(promoted.accessRequest, undefined);
  const listFor = async (cookie) =>
    (await request('admin/accounts', 'GET', undefined, cookie)).body;
  assert.equal((await listFor(other.cookie)).canAssignRoles, true);
  assert.equal((await listFor(adminCookie)).canAssignRoles, false);
  const regular = { email: 'regular@example.org', name: 'Regular user' };
  const regularId = randomUUID();
  const regularPath = 'admin/accounts/' + regularId;
  await request('admin/accounts', 'POST', { ...regular, access: 'Admin' }, adminCookie, 403);
  await existing.insertOne({
    _id: randomUUID(),
    owner: regularId,
    ...regular,
    emailVerifiedAt: new Date(),
    ...(await credentials(randomUUID()))
  });
  const promote = { ...roleEdit('Admin'), ...regular };
  await request(regularPath, 'POST', promote, adminCookie, 403);
  await request(
    regularPath,
    'POST',
    { action: 'edit', ...regular, name: 'Edited name' },
    adminCookie
  );
  assert.equal((await existing.findOne({ owner: regularId })).name, 'Edited name');
  await request(regularPath, 'POST', promote, other.cookie);
  assert.equal((await listFor(adminCookie)).items.find((r) => r.id === regularId).protected, true);
  for (const action of ['suspend', 'reset', 'delete', 'revoke'])
    await request(regularPath, 'POST', { action }, adminCookie, 403);
  await request(regularPath, 'POST', { action: 'suspend' }, other.cookie);
  await request(regularPath, 'POST', { action: 'restore' }, adminCookie, 403);
  await request(regularPath, 'POST', { action: 'delete' }, other.cookie);

  await request(rolePath, 'POST', roleEdit('User', 'Admin'), adminCookie, 403);
  await request(
    'admin/accounts/' + protectedAccount.id,
    'POST',
    { action: 'delete' },
    adminCookie,
    403
  );
  await request(rolePath, 'POST', roleEdit('User'), other.cookie, 409);
  await request(
    rolePath,
    'POST',
    { ...roleEdit('Admin', 'Admin'), email: 'different@example.org' },
    other.cookie,
    409
  );
  const updated = (await request(edit, 'PUT', { ...saved, projects: [] }, adminCookie)).body;
  assert.deepEqual((await request('portfolio')).body.projects, []);
  await request(edit, 'PUT', { ...updated, blog: [{ ...post, published: true }] }, adminCookie);
  assert.equal((await request('portfolio')).body.blog[0].slug, 'first-post');
  assert.deepEqual(
    (await request('admin/reviews', 'GET', undefined, adminCookie)).body.submissions,
    []
  );
  const revision = (await request('portfolio')).body.revision;
  const pause = { maintenance: true, revision };
  const waiting = request('portfolio/updates?since=' + revision);
  const paused = (await request(mode, 'PATCH', pause, adminCookie)).body;
  assert.equal(paused.maintenance, true);
  assert.equal((await waiting).body.revision, paused.revision);
  await request(mode, 'PATCH', pause, other.cookie, 409);
  assert.deepEqual((await request('portfolio', 'GET', undefined, '', 503)).body, {
    maintenance: true,
    revision: paused.revision
  });
  // A role change invalidates existing sessions, including the dashboard cookie.
  await request(rolePath, 'POST', roleEdit('User', 'Admin'), other.cookie);
  await request('admin/session', 'GET', undefined, adminCookie, 401);
  const demoted = await loginFormer();
  assert.equal(demoted.body.teamRole, 'User');
  await request('admin/portfolio', 'GET', undefined, demoted.cookie, 403);
  await request('auth/me', 'GET', undefined, demoted.cookie);
  const hidden = (await request('portfolio', 'GET', undefined, '', 503)).body;
  await request(mode, 'PATCH', { maintenance: false, revision: hidden.revision }, alice.cookie);
  const published = (await request('portfolio')).body;
  assert.equal(published.blog[0].slug, 'first-post');
  assert.deepEqual(published.projects, []);
  const session = await request('auth/login', 'POST', one);
  assert.equal(session.cookie.split('.').length, 3);
  await request('auth/me', 'GET', undefined, session.cookie + 'x', 401);
  for (const [resource, data, field] of [
    [
      'products',
      { name: 'Blue phone', price: 25, category: 'Electronics', description: 'An example phone' },
      'name'
    ],
    [
      'users',
      {
        first_name: 'Blue',
        last_name: 'Smith',
        role: 'Developer',
        email: 'test@example.org',
        phone: '123',
        status: 'Active'
      },
      'first_name'
    ]
  ]) {
    const result = await request(resource, 'POST', data, alice.cookie, 201);
    const id = result.body[resource.slice(0, -1)].id;
    const path = resource + '/' + id;
    assert.equal((await request('overview', 'GET', undefined, alice.cookie)).body[resource], 1);
    assert.equal((await request('overview', 'GET', undefined, other.cookie)).body[resource], 0);
    const list = await request(resource + '?search=blu&limit=1', 'GET', undefined, session.cookie);
    assert.equal(list.body[resource][0].id, id);
    const filters =
      resource === 'products'
        ? 'categories=Other,%20Electronics&roles=Unknown'
        : 'roles=Other.%20Developer&categories=Unknown';
    const filtered = await request(
      resource + '?search=%20blu%20&' + filters,
      'GET',
      undefined,
      session.cookie
    );
    assert.equal(filtered.body[resource][0].id, id);
    if (resource === 'products') {
      const byKey = await request(
        'products?categories=electronics',
        'GET',
        undefined,
        session.cookie
      );
      assert.equal(byKey.body.products[0].id, id);
    }
    const empty = await request(
      resource + '?roles=Unknown&categories=Unknown',
      'GET',
      undefined,
      session.cookie
    );
    assert.deepEqual(empty.body[resource], []);
    assert.equal(
      (await request(resource, 'GET', undefined, other.cookie)).body[resource].length,
      0
    );
    await request(path, 'GET', undefined, other.cookie, 404);
    await request(path, 'PUT', data, other.cookie, 404);
    await request(path, 'DELETE', undefined, other.cookie, 404);
    await request(path, 'PUT', { ...data, [field]: 'Updated' }, alice.cookie);
    assert.equal(
      (await request(path, 'GET', undefined, session.cookie)).body[resource.slice(0, -1)][field],
      'Updated'
    );
    await request(path, 'DELETE', undefined, alice.cookie);
    await request(path, 'GET', undefined, session.cookie, 404);
  }
  const apps = 'admin/applications';
  await request(apps, 'POST', { name: 'Test' }, visitor.cookie, 403);
  await request(apps, 'POST', { name: 'Portfolio' }, alice.cookie, 409);
  const app = (await request(apps, 'POST', { name: 'Notes' }, alice.cookie, 201)).body;
  await request(apps, 'POST', { name: ' notes ' }, alice.cookie, 409);
  await request(apps + '/' + app.id, 'PATCH', { name: 'Private notes' }, other.cookie, 404);
  await request(apps + '/' + app.id, 'PATCH', { name: 'My notes' }, alice.cookie);
  assert.deepEqual(
    (await request(apps, 'GET', undefined, session.cookie)).body.map((item) => item.name),
    ['Portfolio', 'My notes']
  );
  assert.equal((await request(apps, 'GET', undefined, other.cookie)).body.length, 1);
  await request('users', 'GET', undefined, other.cookie, 404, app.id);
  await request('admin/portfolio', 'GET', undefined, alice.cookie, 403, app.id);
  const directoryUser = {
    first_name: 'User',
    last_name: 'One',
    role: 'Developer',
    email: 'test@example.org',
    phone: '123',
    status: 'Active'
  };
  const created = (await request('users', 'POST', directoryUser, alice.cookie, 201, app.id)).body
    .user;
  const second = (await request(apps, 'POST', { name: 'Calendar' }, alice.cookie, 201)).body;

  const base = 'apps/' + app.id + '/auth';
  const calendar = 'apps/' + second.id + '/auth';
  const member = { ...one, password: randomUUID(), code: await issue(one.email, base) };
  await request(calendar + '/signup', 'POST', member, '', 400);
  const joined = await request(base + '/signup', 'POST', member);
  assert.equal(joined.body.admin, false);
  assert.equal(joined.body.email, one.email);
  await request(
    'admin/accounts',
    'GET',
    undefined,
    joined.cookie.replace('app-' + app.id, 'dashboard'),
    401
  );
  await request(calendar + '/me', 'GET', undefined, joined.cookie.replace(app.id, second.id), 401);
  await request(calendar + '/logout', 'POST', {}, joined.cookie.replace(app.id, second.id));
  await request(base + '/me', 'PATCH', { name: 'Updated name' }, joined.cookie);
  const list = 'admin/accounts';
  await request(list, 'GET', undefined, other.cookie, 404, app.id);
  const records = (await request(list + '?q=Updated', 'GET', undefined, alice.cookie, 200, app.id))
    .body.items;
  assert.equal(records.length, 1);
  assert.equal(records[0].email, one.email);
  assert.equal(records[0].hash, undefined);
  assert.equal(
    (await request(list, 'GET', undefined, alice.cookie, 200, second.id)).body.items.length,
    0
  );
  await request(list + '?pageSize=51', 'GET', undefined, alice.cookie, 400);
  const firstPage = (await request(list + '?pageSize=1', 'GET', undefined, alice.cookie)).body;
  const nextPage = (await request(list + '?pageSize=1&page=2', 'GET', undefined, alice.cookie))
    .body;
  const filtered = (
    await request(list + '?q=visitor%40example.org', 'GET', undefined, alice.cookie)
  ).body;
  assert.equal(filtered.total, 1);
  assert.deepEqual(filtered.counts, { active: 1, pending: 0, suspended: 0 });
  assert.equal(firstPage.items.length, 1);
  assert.equal(firstPage.more, true);
  assert.equal(nextPage.total, firstPage.total);
  assert.notEqual(nextPage.items[0].id, firstPage.items[0].id);
  const protectedAdmin = (await request(list, 'GET', undefined, alice.cookie)).body.items.find(
    (a) => a.email === one.email
  );
  await request(list + '/' + protectedAdmin.id, 'POST', { action: 'delete' }, alice.cookie, 403);
  const manage = (action, id = app.id, status = 200) =>
    request(list + '/' + records[0].id, 'POST', { action }, alice.cookie, status, id);
  await manage('delete', second.id, 404);
  await manage('revoke');
  await request(base + '/me', 'GET', undefined, joined.cookie, 401);
  const signedIn = await request(base + '/login', 'POST', member);
  await manage('suspend');
  await request(base + '/me', 'GET', undefined, signedIn.cookie, 401);
  await request(base + '/login', 'POST', member, '', 401);
  await manage('restore');
  const [[{ body: recovery }]] = await Promise.all([
    once(api, 'message'),
    request(base + '/forgot', 'POST', { email: member.email })
  ]);
  assert.ok(recovery.text.includes('/apps/' + app.id + '/reset#'));
  const newCredentials = {
    code: recovery.text.match(/reset#([a-f0-9]{64})/)[1],
    password: randomUUID()
  };
  await waitForReset(newCredentials.code);
  await request(calendar + '/reset', 'POST', newCredentials, '', 400);
  await request(base + '/reset', 'POST', newCredentials);
  const restored = await request(base + '/login', 'POST', {
    email: member.email,
    password: newCredentials.password
  });
  await manage('delete');
  await request(base + '/me', 'GET', undefined, restored.cookie, 401);
  await request('auth/me', 'GET', undefined, alice.cookie);
  {
    const invite = {
      name: 'Invited member',
      firstName: 'Invited',
      lastName: 'member',
      phone: '+91 12345 67890',
      status: 'Active',
      email: 'new@example.org'
    };
    const registration = 'admin/registration';
    await request(list, 'POST', invite, visitor.cookie, 403, app.id);
    await request(list, 'POST', one, alice.cookie, 403);
    await request(registration, 'PATCH', { inviteOnly: true }, other.cookie, 404, app.id);
    await request(registration, 'PATCH', { inviteOnly: true }, alice.cookie, 200, app.id);
    await request(base + '/request-code', 'POST', invite, '', 403);
    await request(base + '/signup', 'POST', member, '', 403);
    await request(
      list,
      'POST',
      { ...invite, email: 'rejected@example.org' },
      alice.cookie,
      502,
      app.id
    );
    async function sent(path, data, expected = 200) {
      const event = once(api, 'message', { signal: AbortSignal.timeout(5000) });
      await request(path, 'POST', data, alice.cookie, expected, app.id);
      return (await event)[0].body;
    }

    await request(list, 'POST', { ...invite, access: 'Admin' }, alice.cookie, 400, app.id);
    await request(list, 'POST', { ...invite, role: 'Admin' }, alice.cookie, 400, app.id);
    await request(list, 'POST', { ...invite, status: 'Inactive' }, alice.cookie, 201, app.id);
    const inactive = (
      await request(list + '?status=suspended', 'GET', undefined, alice.cookie, 200, app.id)
    ).body.items[0];
    assert.equal(inactive.expires, undefined);
    assert.equal(inactive.suspended, true);
    await request(
      list + '/' + inactive.id,
      'POST',
      { action: 'delete' },
      alice.cookie,
      200,
      app.id
    );
    const invitation = await sent(list, invite, 201);
    assert.ok(invitation.text.includes('/apps/' + app.id + '/reset#'));
    assert.match(invitation.text, /24 hours/);
    await request(list, 'POST', invite, alice.cookie, 409, app.id);
    const members = async (query = '') =>
      (await request(list + query, 'GET', undefined, alice.cookie, 200, app.id)).body;
    const pending = await members('?status=pending');
    assert.equal(pending.inviteOnly, true);
    assert.equal(pending.total, 1);
    assert.equal(pending.items[0].verified, false);
    assert.equal(pending.items[0].access, 'User');
    for (const key of ['phone', 'firstName', 'lastName'])
      assert.equal(pending.items[0][key], invite[key]);
    assert.ok(!JSON.stringify(pending).includes(setupCode(invitation)));
    const accountPath = list + '/' + pending.items[0].id;
    const password = randomUUID();
    const firstSetup = { code: setupCode(invitation), password };
    await request(calendar + '/reset', 'POST', firstSetup, '', 400);
    await client
      .db()
      .collection('accounts')
      .updateOne({ email: invite.email }, { $set: { 'setup.until': new Date(0) } });
    await request(base + '/reset', 'POST', firstSetup, '', 400);
    const fresh = { code: setupCode(await sent(accountPath, { action: 'resend' })), password };
    await request(base + '/reset', 'POST', fresh);
    await request(base + '/reset', 'POST', fresh, '', 400);
    const access = await request(base + '/login', 'POST', { ...invite, password });
    assert.equal((await members('?status=active')).items[0].sessions, 1);
    const note = await sent(accountPath, {
      action: 'message',
      subject: 'A <test>',
      message: 'Hello <script> & welcome'
    });
    assert.equal(note.to[0].email, invite.email);
    assert.ok(note.html.includes('&lt;script&gt; &amp; welcome'));
    const recoveryMail = await sent(accountPath, { action: 'reset' });
    assert.match(recoveryMail.text, /15 minutes/);
    const update = { action: 'edit', name: 'Another name', email: 'changed@example.org' };
    await request(accountPath, 'POST', update, alice.cookie, 404, second.id);
    const newAddress = await sent(accountPath, update);
    assert.equal(newAddress.to[0].email, update.email);
    assert.equal((await members()).items[0].email, invite.email);
    await request(base + '/reset', 'POST', { code: setupCode(newAddress), password });
    await request(base + '/reset', 'POST', { code: setupCode(recoveryMail), password }, '', 400);
    await request(base + '/me', 'GET', undefined, access.cookie, 401);
    await request(base + '/login', 'POST', { ...invite, password }, '', 401);
    assert.equal(
      (await request(base + '/login', 'POST', { ...update, password })).body.name,
      update.name
    );
    await request(accountPath, 'POST', { action: 'delete' }, alice.cookie, 200, app.id);
    await request(registration, 'PATCH', { inviteOnly: false }, alice.cookie, 200, app.id);
  }
  for (const id of ['portfolio', second.id]) {
    assert.equal(
      (await request('users', 'GET', undefined, alice.cookie, 200, id)).body.users.length,
      0
    );
    await request('users/' + created.id, 'PUT', directoryUser, alice.cookie, 404, id);
    await request('users/' + created.id, 'DELETE', undefined, alice.cookie, 404, id);
  }
  const otherSummary = (await request('overview', 'GET', undefined, session.cookie, 200, app.id))
    .body;
  assert.equal(otherSummary.users, 1);
  assert.equal('portfolio' in otherSummary, false);
  assert.equal(
    (await request('users', 'GET', undefined, session.cookie, 200, app.id)).body.users[0].id,
    created.id
  );
  const state = {
    columns: { backlog: [{ title: 'Test', id: '1', priority: 'low' }], inProgress: [], done: [] }
  };
  await request('state/chat', 'PUT', {}, alice.cookie, 400);
  assert.equal((await request('state/chat', 'GET', undefined, alice.cookie)).body, null);
  const profile = { name: 'Alice', username: 'alice', email: 'alice@example.org', bio: '' };
  for (const website of ['javascript:alert(1)', 'https://user:secret@example.org']) {
    await request('state/profile', 'PUT', { ...profile, website }, alice.cookie, 400);
  }
  const website = 'https://example.org/profile';
  await request('state/profile', 'PUT', { ...profile, website }, alice.cookie);
  assert.equal(
    (await request('state/profile', 'GET', undefined, session.cookie)).body.website,
    website
  );
  await request('state/kanban', 'PUT', state, alice.cookie);
  assert.equal(
    (await request('state', 'GET', undefined, alice.cookie, 200, app.id)).body.kanban,
    null
  );
  assert.equal(
    (await request('overview', 'GET', undefined, alice.cookie, 200, app.id)).body.openTasks,
    0
  );
  await request('state', 'GET', undefined, '', 401);
  assert.deepEqual((await request('state', 'GET', undefined, session.cookie)).body, {
    kanban: state,
    notifications: null
  });
  assert.deepEqual((await request('state', 'GET', undefined, other.cookie)).body, {
    kanban: null,
    notifications: null
  });
  assert.deepEqual((await request('state/kanban', 'GET', undefined, session.cookie)).body, state);
  assert.equal((await request('state/kanban', 'GET', undefined, other.cookie)).body, null);
  const password = randomUUID();
  const change = await request(
    'auth/password',
    'POST',
    { current: one.password, password },
    alice.cookie
  );
  await request('auth/me', 'GET', undefined, session.cookie, 401);
  await request('auth/login', 'POST', one, '', 401);
  await request('auth/login', 'POST', { ...one, password });
  await request('auth/logout', 'POST', {}, change.cookie);
  await request('auth/me', 'GET', undefined, change.cookie, 401);

  const active = await request('auth/login', 'POST', { ...one, password });
  const delivery = once(api, 'message');
  await request('auth/forgot', 'POST', { email: one.email });
  const [requestInfo] = await Promise.race([
    delivery,
    new Promise((_, reject) => setTimeout(() => reject(Error('No reset mail')), 5000).unref())
  ]);
  assert.equal(requestInfo.url, 'https://send.api.mailtrap.io/api/send');
  assert.equal(requestInfo.authorized, true);
  assert.equal(requestInfo.method, 'POST');
  const mail = requestInfo.body;
  assert.equal(mail.from.email, 'support@example.org');
  assert.deepEqual(mail.to, [{ email: one.email }]);
  const code = mail.text.match(/reset#([a-f0-9]{64})/)[1];
  assert.ok(mail.html.includes('href="' + origin + '/auth/reset#' + code + '"'));
  assert.match(mail.html, /#141414/);
  assert.match(mail.html, /15 minutes/);
  await waitForReset(code);
  const reset = { code, password: randomUUID() };
  await request('auth/reset', 'POST', reset);
  await request('auth/reset', 'POST', reset, '', 400);
  await request('auth/me', 'GET', undefined, active.cookie, 401);
  await request('auth/login', 'POST', { ...one, password: reset.password });
  await t.test(
    'self-deletion checks credentials and scope before removing personal data',
    async () => {
      const db = client.db();
      const address = 'closure@example.org';
      const appId = randomUUID();
      await db
        .collection('applications')
        .insertOne({ _id: appId, name: 'Test app', owner: randomUUID(), key: 'test-app' });
      const owner = randomUUID();
      const account = { ...legacy, _id: randomUUID(), email: address, owner, newsletter: true };
      await existing.insertMany([
        account,
        { ...account, _id: randomUUID(), appId, owner: randomUUID() }
      ]);
      const access = { email: address, password: legacyPassword };
      const login = async (base) => (await request(base + '/login', 'POST', access)).cookie;
      const cookie = await login('auth');
      const other = await login('auth');
      const base = 'apps/' + appId + '/auth';
      const scoped = await login(base);
      const me = (cookie, base = 'auth') => request(base + '/me', 'GET', undefined, cookie);
      const { member, canDelete } = (await me(cookie)).body;
      assert.equal(canDelete, true);
      const proof = { member, current: legacyPassword, confirm: 'DELETE' };
      const remove = (body, status, session = cookie, path = 'auth') =>
        request(path + '/me', 'DELETE', body, session, status);
      await remove(proof, 401, '');
      await remove(proof, 409, scoped, base);
      await remove({ ...proof, confirm: 'cancel' }, 400);
      await remove({ ...proof, owner: randomUUID() }, 400);
      await remove({ ...proof, current: randomUUID() }, 400);
      await request('auth/me/deletion-code', 'POST', { member }, cookie, 400);
      const staff = (await request('auth/login', 'POST', { ...one, password: reset.password }))
        .cookie;
      assert.equal((await me(staff)).body.canDelete, false);
      await remove(proof, 403, staff);
      await existing.updateOne({ owner }, { $set: { access: 'Admin' } });
      await remove(proof, 403);
      const recovery = randomUUID();
      await existing.updateOne(
        { owner },
        {
          $unset: { access: 1 },
          $set: {
            factor: { secret: 'unavailable', last: 0, recovery: [digest(recovery)] }
          }
        }
      );
      await remove(proof, 400);
      await remove({ ...proof, factor: 'wrong' }, 400);
      const links = db.collection('short_links');
      const codes = db.collection('qr_codes');
      await links.insertMany([
        { _id: 'reserved', creator: owner, destination: 'private' },
        { _id: 'others', creator: 'someone' }
      ]);
      await codes.insertOne({ creator: owner, ciphertext: 'private' });
      await db.collection('oauth_flows').insertOne({ owner });
      const deleted = await remove({ ...proof, factor: recovery }, 200);
      assert.equal(deleted.cookie, 'dashboard=');
      assert.equal(await existing.countDocuments({ owner }), 0);
      assert.equal(await db.collection('sessions').countDocuments({ owner }), 0);
      assert.equal(await db.collection('oauth_flows').countDocuments({ owner }), 0);
      assert.equal(await codes.countDocuments({ creator: owner }), 0);
      assert.deepEqual(await links.findOne({ _id: 'reserved' }), {
        _id: 'reserved',
        removed: true
      });
      assert.equal(await links.countDocuments({ creator: 'someone' }), 1);
      await request('auth/me', 'GET', undefined, other, 401);
      await remove(proof, 401);
      await request('auth/login', 'POST', access, '', 401);

      // Simulate an existing Google-only session in the other account. No external provider is contacted.
      const appMember = (await me(scoped, base)).body.member;
      await existing.updateOne(
        { appId, email: address },
        { $set: { socialOnly: true, providers: { google: 'test' } } }
      );
      await request(base + '/login', 'POST', access, '', 401);
      await request(
        base + '/password',
        'POST',
        { current: legacyPassword, password: randomUUID() },
        scoped,
        409
      );
      await request(
        base + '/factor',
        'POST',
        { action: 'start', password: legacyPassword },
        scoped,
        409
      );
      await remove({ ...proof, member: appMember }, 400, scoped, base);
      const send = (status) =>
        request(base + '/me/deletion-code', 'POST', { member: appMember }, scoped, status);
      const [[{ body: mail }]] = await Promise.all([once(api, 'message'), send(200)]);
      assert.equal(mail.to[0].email, address);
      assert.match(mail.subject, /deletion/);
      assert.match(mail.html, /Test app/);
      const code = mail.text.match(/\b\d{6}\b/)[0];
      await send(429);
      assert.equal(
        await db.collection('signup_codes').countDocuments({ _id: appId + ':' + address }),
        0
      );
      const emailProof = { member: appMember, confirm: 'DELETE', code };
      await remove(
        { ...emailProof, code: code === '000000' ? '111111' : '000000' },
        400,
        scoped,
        base
      );
      const result = await remove(emailProof, 200, scoped, base);
      assert.equal(result.cookie, 'app-' + appId + '=');
      await request(base + '/me', 'GET', undefined, scoped, 401);
      assert.equal(await existing.countDocuments({ email: address }), 0);
    }
  );
});

test('Mailtrap sandbox routing and rejected submissions', async () => {
  const config = mailtrapConfig({
    APP_ORIGIN: 'https://example.org',
    MAIL_FROM: 'support@example.org',
    MAILTRAP_API_TOKEN: 'test-only',
    MAILTRAP_INBOX_ID: '123'
  });
  assert.equal(config.url, 'https://sandbox.api.mailtrap.io/api/send/123');
  for (const status of [200, 401, 429]) {
    await assert.rejects(
      sendReset(config, 'user@example.org', 'test', async () =>
        Response.json({ success: false }, { status })
      ),
      /Mailtrap rejected/
    );
  }
});

test('Mailtrap accepts a display sender and retries a temporary outage with the same message', async () => {
  const settings = {
    MAILTRAP_API_TOKEN: ' Bearer test-only ',
    MAIL_FROM: 'Shefin Dashboard <support@example.org>',
    MAILTRAP_INBOX_ID: '  '
  };
  assert.equal(mailtrapConfig({ ...settings, NODE_ENV: 'production' }), null);
  assert.equal(mailtrapConfig({ ...settings, MAILTRAP_API_TOKEN: '' }), null);
  const config = mailtrapConfig(settings);
  assert.equal(config.sandbox, false);
  assert.equal(config.origin, 'http://localhost:3000');
  const attempts = [];
  await sendReset(config, 'user@example.org', 'test', async (url, options) => {
    assert.equal(url, 'https://send.api.mailtrap.io/api/send');
    assert.equal(options.headers.Authorization, 'Bearer test-only');
    assert.equal(JSON.parse(options.body).from.email, 'support@example.org');
    attempts.push(options.body);
    return attempts.length === 1
      ? new Response(null, { status: 503 })
      : Response.json({ success: true });
  });
  assert.equal(attempts.length, 2);
  assert.equal(attempts[0], attempts[1]);
});
