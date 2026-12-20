import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { Collection, MongoNetworkError } from 'mongodb';

process.env.NODE_ENV = 'test';
process.env.APP_ORIGIN = 'https://example.org';
process.env.MAILTRAP_API_TOKEN = 'test-only';
process.env.MAIL_FROM = 'support@example.org';
const { app } = await import('../dist/app.js');

async function listen(t) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return 'http://127.0.0.1:' + server.address().port;
}

test('invalid requests return safe JSON with distinct server request IDs', async (t) => {
  const base = await listen(t);
  const ids = new Set();
  for (const [body, status, code, type = 'application/json'] of [
    ['{"password":"private"', 400, 'INVALID_JSON'],
    ['{"email":{"toString":null}}', 400, 'INVALID_INPUT'],
    ['{}', 415, 'UNSUPPORTED_MEDIA_TYPE', 'text/plain'],
    [JSON.stringify({ data: 'x'.repeat(1024 * 1024) }), 413, 'BODY_TOO_LARGE']
  ]) {
    const res = await fetch(base + '/api/auth/login', {
      method: 'POST',
      body,
      headers: { 'Content-Type': type, origin: process.env.APP_ORIGIN, 'X-Request-Id': 'client' }
    });
    assert.equal(res.status, status);
    const message = await res.json();
    assert.equal(message.code, code);
    assert.doesNotMatch(JSON.stringify(message), /private/);
    const id = res.headers.get('X-Request-Id');
    assert.match(id, /^[a-f0-9-]{36}$/);
    assert.ok(!ids.has(id));
    ids.add(id);
  }
  const missing = await fetch(base + '/missing');
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, 'NOT_FOUND');
});

test('unavailable storage and invalid stored content are server errors, including live reads', async (t) => {
  const base = await listen(t);
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')));
  t.mock.method(
    (await import('../dist/services/activity.js')).activity,
    'insertOne',
    async () => ({})
  );
  // Isolate the live invalidations emitted by the mocked audit insert.
  t.mock.method(Collection.prototype, 'updateOne', async () => ({}));
  let unavailable = true;
  t.mock.method(Collection.prototype, 'findOne', async () => {
    if (unavailable) throw new MongoNetworkError('private database details');
    return { name: 'private' };
  });
  for (const path of ['/api/portfolio', '/api/portfolio/updates?since=0']) {
    const res = await fetch(base + path);
    assert.equal(res.status, 503);
    assert.equal(res.headers.get('Retry-After'), '5');
    const problem = await res.json();
    assert.equal(problem.code, 'SERVICE_UNAVAILABLE');
    const { diagnostics } = await import('../dist/middleware/incidents.js');
    const incident = diagnostics().recent[0];
    assert.equal(incident.code, 'DATABASE_UNAVAILABLE');
    assert.equal(incident.requestId, problem.requestId);
    assert.doesNotMatch(JSON.stringify(incident), /private|since=/);
    assert.equal(problem.requestId, res.headers.get('X-Request-Id'));
    assert.ok(logs.some((line) => line.includes(problem.requestId)));
    assert.doesNotMatch(JSON.stringify(problem), /private/);
  }
  unavailable = false;
  const invalid = await fetch(base + '/api/portfolio');
  assert.equal(invalid.status, 500);
  assert.equal((await invalid.json()).code, 'INTERNAL_ERROR');
  assert.doesNotMatch(logs.join(' '), /private/);
});

test('admin reset distinguishes failed delivery from a failed database write', async (t) => {
  const { accounts } = await import('../dist/config/database.js');
  const { manageAccount } = await import('../dist/controllers/accounts.js');
  const target = {
    owner: 'recipient',
    email: 'recipient@example.org',
    emailVerifiedAt: new Date()
  };
  const req = {
    account: { ...target, owner: 'admin', email: 'admin@example.org', access: 'Admin' },
    params: { id: target.owner },
    body: { action: 'reset' }
  };
  const res = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json() {}
  };
  t.mock.method(accounts, 'findOne', async () => target);
  const writes = [];
  t.mock.method(accounts, 'findOneAndUpdate', async (filter, change) => {
    writes.push({ filter, change });
    return { version: 'existing' };
  });
  t.mock.method(accounts, 'updateOne', async (filter, change) => {
    writes.push({ filter, change });
    return { matchedCount: 1 };
  });
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ success: false }, { status: 403 })
  );
  await manageAccount(req, res);
  assert.equal(res.statusCode, 502);
  assert.equal(writes.length, 2);
  assert.ok(writes[0].change.$set.resetRequest);
  assert.equal(writes[1].filter.resetRequest, writes[0].change.$set.resetRequest);
  assert.equal(writes[1].filter.version, 'existing');
  assert.deepEqual(writes[1].change, { $unset: { resetRequest: 1 } });
  accounts.findOneAndUpdate.mock.mockImplementation(async () => {
    throw new MongoNetworkError('unavailable');
  });
  await assert.rejects(manageAccount(req, res), MongoNetworkError);
});

test('recovery bursts return safe retry instructions without blocking login', async (t) => {
  const base = await listen(t);
  const send = (route) =>
    fetch(base + '/api/auth/' + route, {
      method: 'POST',
      headers: { origin: process.env.APP_ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'invalid' })
    });
  for (let i = 0; i < 5; i++) assert.equal((await send('forgot')).status, 400);
  const blocked = await send('forgot');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal(blocked.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(blocked.headers.get('x-frame-options'), 'DENY');
  assert.equal((await send('login')).status, 400);
  const { diagnostics } = await import('../dist/middleware/incidents.js');
  assert.ok(diagnostics().limited > 0);
});

test('simultaneous public reads share work by section and recover after failure', async (t) => {
  const { collection, readPublicResponse } = await import('../dist/services/portfolio-store.js');
  const find = t.mock.method(collection, 'findOne', async () => null);
  const pages = await Promise.all(Array.from({ length: 20 }, () => readPublicResponse('blog')));
  assert.equal(find.mock.calls.length, 1);
  assert.ok(pages[1].site.blog.length);
  pages[0].site.blog = [];
  assert.ok(pages[1].site.blog.length);
  await Promise.all([
    readPublicResponse('blog'),
    readPublicResponse('projects'),
    readPublicResponse()
  ]);
  assert.equal(find.mock.calls.length, 4);
  find.mock.mockImplementationOnce(async () => {
    throw new MongoNetworkError('offline');
  });
  await assert.rejects(readPublicResponse(), MongoNetworkError);
  assert.ok((await readPublicResponse()).site);
});

test('health probes share a bounded ping and retry after failure', async (t) => {
  const { db, ping } = await import('../dist/config/database.js');
  const check = t.mock.method(db, 'command', async () => ({ ok: 1 }));
  check.mock.mockImplementationOnce(async () => {
    throw new MongoNetworkError('offline');
  });
  const failed = await Promise.allSettled([ping(), ping()]);
  assert.ok(failed.every((response) => response.status === 'rejected'));
  assert.equal(check.mock.calls.length, 1);
  assert.equal(check.mock.calls[0].arguments[1].timeoutMS, 2500);
  assert.equal((await ping()).ok, 1);
});
