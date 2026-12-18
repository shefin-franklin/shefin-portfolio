import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchResponse, readJson, responseError, RequestError } from '../src/lib/http.ts';

test('a timed out write is not replayed and caller cancellation stays distinguishable', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url, { signal }) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, 1000);
        const cancel = () => {
          clearTimeout(timer);
          reject(signal.reason);
        };
        if (signal.aborted) cancel();
        else signal.addEventListener('abort', cancel, { once: true });
      })
  );
  await assert.rejects(
    fetchResponse('/api/example', { method: 'POST' }, 10),
    /timed out.*before retrying/
  );
  assert.equal(fetch.mock.callCount(), 1);
  await assert.rejects(fetchResponse('/api/example', { signal: AbortSignal.abort() }), {
    name: 'AbortError'
  });
});

test('an HTML gateway page or truncated JSON cannot confirm a successful write', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>private gateway text</html>'));
  await assert.rejects(
    fetchResponse('/api/example', { method: 'PUT' }),
    /Unexpected server response/
  );
  await assert.rejects(readJson(new Response('{"ok":')), RequestError);
});

test('safe errors include server references and do not expose gateway HTML', async () => {
  const failure = await responseError(
    new Response('<html>invalid</html>', {
      status: 502,
      headers: { 'X-Request-Id': 'reference-42' }
    })
  );
  assert.equal(failure.status, 502);
  assert.match(failure.message, /Reference reference-42/);
  assert.doesNotMatch(failure.message, /html/);
  const forbidden = await responseError(
    Response.json({ error: 'Protected account.' }, { status: 403 })
  );
  assert.equal(forbidden.message, 'Protected account.');
  assert.equal(forbidden.status, 403);
});

test('a session service outage returns a temporary private response', async () => {
  const { dashboardUnavailable } = await import('../src/lib/dashboard-unavailable.ts');
  const response = dashboardUnavailable();
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('retry-after'), '5');
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.match(await response.text(), /Try again/);
});
