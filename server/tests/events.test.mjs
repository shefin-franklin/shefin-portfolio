import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';

const time = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();
const origin = 'https://events.example.org';
const owner = 'owner@example.org';
Object.assign(process.env, {
  NODE_ENV: 'test',
  APP_ORIGIN: origin,
  JWT_SECRET: randomUUID(),
  MONGODB_URI: 'mongodb://127.0.0.1:27017/events_' + randomUUID().replaceAll('-', ''),
  RAZORPAY_KEY_ID: 'rzp_test_fake',
  RAZORPAY_KEY_SECRET: 'fake',
  EVENTFORGE_MERCHANT_EMAIL: owner,
  MAILTRAP_API_TOKEN: 'fake',
  MAIL_FROM: 'test@example.org',
  MAILTRAP_INBOX_ID: '123'
});
const { app } = await import('../dist/app.js');
const { accounts, db, client, connect } = await import('../dist/config/database.js');
const { runEventJobs } = await import('../dist/services/event-jobs.js');
const { credentials } = await import('../dist/utils/crypto.js');
const { removeAccount } = await import('../dist/services/account-removal.js');
test('EventForge access, ticket races, promotions, delivery, checkout, verification and cleanup', async (t) => {
  await connect();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });
  const api = 'http://127.0.0.1:' + server.address().port + '/api/';
  const real = globalThis.fetch;
  const messages = [];
  let payment,
    paid = false,
    mismatch = false;
  let expectedAmount = 12000;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).startsWith(api)) return real(url, init);
    if (String(url).startsWith('https://sandbox.api.mailtrap.io/')) {
      messages.push(JSON.parse(init.body));
      return Response.json({ success: true });
    }
    assert.ok(String(url).startsWith('https://api.razorpay.com/v1/payment_links'));
    if (init.method === 'POST') {
      const data = JSON.parse(init.body);
      assert.equal(data.amount, expectedAmount);
      payment = {
        id: 'plink_UnitTest',
        amount: data.amount,
        amount_paid: 0,
        currency: 'INR',
        short_url: 'https://rzp.io/test',
        reference_id: data.reference_id,
        status: 'created'
      };
    }
    return Response.json(
      paid ? { ...payment, status: 'paid', amount_paid: mismatch ? 1 : expectedAmount } : payment
    );
  });
  const password = randomUUID(),
    identity = await credentials(password);
  async function login(email) {
    await accounts.insertOne({
      ...identity,
      _id: email,
      email,
      name: 'Member',
      owner: randomUUID(),
      emailVerifiedAt: new Date()
    });
    const headers = { origin, 'content-type': 'application/json' };
    const res = await fetch(api + 'auth/login', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password })
    });
    assert.equal(res.status, 200);
    headers.cookie = res.headers.get('set-cookie').split(';')[0];
    const { id } = await (await fetch(api + 'auth/tool-session', { headers })).json();
    return async (path, body, expected = 200) => {
      const result = await fetch(api + 'events/' + path + '?member=' + id, {
        headers,
        method: body ? 'POST' : 'GET',
        body: JSON.stringify(body)
      });
      const data = await result.json();
      if (expected) assert.equal(result.status, expected, JSON.stringify(data).slice(0, 260));
      return expected ? data : result.status;
    };
  }
  const host = await login(owner),
    one = await login('first@example.org'),
    two = await login('second@example.org'),
    staff = await login('staff@example.org');

  const event = {
    title: 'Intro to design',
    host: 'Design club',
    contact: owner,
    description: 'A practical workshop',
    category: 'Workshop',
    venue: 'Hall A',
    start: time(70),
    end: time(160),
    deadline: time(15),
    capacity: 1,
    price: 0,
    certificates: true,
    listed: true,
    waitlist: true,
    questions: [{ label: 'Track', required: true, choices: ['A', 'B'] }],
    banner: '',
    theme: 'Iris'
  };
  assert.equal((await fetch(api + 'events/mine')).status, 401);
  await host('create', { ...event, deadline: time(-1) }, 400);
  const { id } = await host('create', event, 201);
  const view = api + 'events/public/' + id;
  assert.equal((await fetch(view)).status, 404);
  await one(id, { op: 'publish', version: 1 }, 403);
  await host(id, { op: 'team', email: 'staff@example.org', role: 'volunteer', version: 1 });
  await host(id, { op: 'publish', version: 2 });
  await host(id, { op: 'pause', version: 1 }, 409);
  const search = await (await fetch(api + 'events/discover?search=design')).json();
  assert.equal(search.events[0].id, id);
  for (const filter of ['fee=paid', 'category=Meetup', 'until=' + time(20)]) {
    assert.equal((await (await fetch(api + 'events/discover?' + filter)).json()).events.length, 0);
  }
  assert.equal((await fetch(api + 'events/discover?fee=other')).status, 400);
  const listing = await (await fetch(api + 'events/discover?fee=free&category=Workshop')).json();
  assert.equal(listing.events.length, 1);
  const registration = {
    op: 'register',
    name: 'Participant',
    version: 3,
    consent: true,
    answers: ['A']
  };
  await one(id, { ...registration, answers: ['X'] }, 400);
  await Promise.all([one(id, registration), two(id, registration)]);
  const [a, b] = (await one(id)).ticket.status === 'confirmed' ? [one, two] : [two, one];
  assert.equal((await b(id)).ticket.status, 'waiting');
  assert.equal((await b(id)).ticket.code, undefined);
  await a(id, registration, 409);
  const panel = await host(id);
  assert.equal(panel.confirmed, 1);
  assert.equal(panel.waiting, 1);
  assert.equal(panel.roster[0].code, undefined);
  assert.equal((await staff(id)).roster, undefined);
  await staff(id, { op: 'pause', version: 3 }, 403);
  const anon = await (await fetch(view)).json();
  const poll = await (await fetch(view + '?since=' + encodeURIComponent(anon.cursor))).json();
  assert.deepEqual(poll, { unchanged: true });
  for (const key of ['roster', 'team', 'ticket', 'guests', 'owner', 'address'])
    assert.equal(anon[key], undefined);
  await Promise.all([runEventJobs(), runEventJobs()]);
  assert.equal(messages.length, 2);
  await runEventJobs();
  await runEventJobs();
  assert.equal(messages.filter((m) => m.text.includes('Reminder')).length, 1);
  const old = (await a(id)).ticket.code;
  await a(id, { op: 'withdraw' });
  const promoted = (await b(id)).ticket;
  const replace = { op: 'replacePass', code: promoted.code };
  await a(id, replace, 409);
  await b(id, replace);
  await b(id, replace, 409);
  await staff(id, { op: 'scan', code: promoted.code }, 404);
  const replacement = (await b(id)).ticket;
  const update = {
    ...registration,
    op: 'updateRegistration',
    name: 'Updated participant',
    answers: ['B']
  };
  await b(id, { ...update, answers: ['Z'] }, 400);
  await b(id, update);
  await staff(id, { op: 'scan', code: replacement.code }, 404);
  const guest = (await b(id)).ticket;
  assert.equal(guest.name, update.name);
  assert.deepEqual(guest.answers, ['B']);
  assert.equal(guest.status, 'confirmed');
  await staff(id, { op: 'scan', code: old }, 404);
  await b(id, { op: 'review', rating: 5, comment: 'Test' }, 403);
  const scan = { op: 'scan', code: 'eventforge:' + id + ':' + guest.code };
  await a(id, scan, 403);
  const results = await Promise.all([staff(id, scan, 0), host(id, scan, 0)]);
  assert.deepEqual(results.toSorted(), [200, 409]);
  await b(id, { op: 'withdraw' }, 409);
  await b(id, update, 409);
  await b(id, { op: 'replacePass', code: guest.code }, 409);
  await b(id, { op: 'review', rating: 5, comment: 'Excellent' });
  assert.equal((await host(id)).roster[0].review.rating, 5);
  const certificate = (await b(id)).ticket.certificate;
  const certUrl = api + 'certificates/verify/' + certificate;
  const proof = await (await fetch(certUrl)).json();
  assert.equal(proof.name, guest.name);
  assert.equal(proof.email, undefined);
  await host(id, { op: 'revoke', certificate });
  assert.equal((await fetch(certUrl)).status, 404);
  await host(id, { op: 'team', email: 'staff@example.org', role: 'remove', version: 3 });
  await staff(id, scan, 403);
  const charge = { ...event, price: 120, listed: false };
  await one('create', charge, 403);
  const paidId = (await host('create', charge, 201)).id;
  await host(paidId, { op: 'publish', version: 1 });
  await a(paidId, { ...registration, version: 2 });
  process.env.EVENTFORGE_MERCHANT_EMAIL = 'someoneelse@example.org';
  await a(paidId, { op: 'checkout' }, 409);
  process.env.EVENTFORGE_MERCHANT_EMAIL = owner;
  await a(paidId, { op: 'checkout' });
  await b(paidId, { ...registration, version: 2 });
  assert.equal((await b(paidId)).ticket.status, 'waiting');
  await host(paidId, { op: 'cancel', version: 2 }, 409);
  payment.status = 'expired';
  await a(paidId, { op: 'refresh' });
  assert.equal((await a(paidId)).ticket, undefined);
  assert.equal((await b(paidId)).ticket.status, 'payment');
  await a(paidId, { ...registration, version: 2 });
  await db
    .collection('events')
    .updateOne(
      { _id: paidId, 'guests.status': 'payment' },
      { $set: { 'guests.$.until': Date.now() - 1 } }
    );
  await runEventJobs();
  assert.equal((await b(paidId)).ticket, undefined);
  assert.equal((await a(paidId)).ticket.status, 'payment');
  await a(paidId, { op: 'checkout' });
  await a(paidId, { op: 'refresh' });
  assert.equal((await a(paidId)).ticket.code, undefined);
  paid = true;
  mismatch = true;
  await a(paidId, { op: 'refresh' });
  assert.equal((await a(paidId)).ticket.status, 'payment');
  mismatch = false;
  await a(paidId, { op: 'refresh' });
  assert.ok((await a(paidId)).ticket.code);
  await a(paidId, { op: 'withdraw' }, 409);
  await host(paidId, { op: 'cancel', version: 2 });
  assert.equal((await a(paidId)).phase, 'cancelled');
  const plan = { ...event, capacity: 2, numbered: true, category: 'Cinema' };
  const film = (await host('create', plan, 201)).id;
  await host(film, { op: 'publish', version: 1 });
  const booking = { ...registration, version: 2, places: [2] };
  await one(film, { ...booking, places: [3] }, 400);
  await one(film, { ...booking, places: undefined }, 409);
  const race = await Promise.all([one(film, booking, 0), two(film, booking, 0)]);
  assert.deepEqual(race.toSorted(), [200, 409]);
  const [winner, other] = race[0] === 200 ? [one, two] : [two, one];
  assert.deepEqual((await other(film)).occupied, [2]);
  assert.equal((await (await fetch(api + 'events/public/' + film)).json()).occupied, undefined);
  await host(film, { op: 'edit', version: 2, details: { ...plan, capacity: 1 } }, 409);
  await host(film, { op: 'edit', version: 2, details: { ...plan, numbered: false } }, 409);
  await winner(film, { ...booking, op: 'updateRegistration', places: [1] });
  await other(film, booking);
  await winner(film, { ...booking, op: 'updateRegistration' }, 409);
  const discover = async (query) =>
    (await (await fetch(api + 'events/discover?category=Cinema&' + query)).json()).events;
  assert.equal((await discover('order=popular'))[0].id, film);
  assert.deepEqual(await discover('available=1'), []);
  assert.deepEqual(await discover('from=' + time(90)), []);
  await staff(film, { ...booking, places: undefined });
  assert.equal((await staff(film)).ticket.status, 'waiting');
  await winner(film, { op: 'withdraw' });
  assert.equal((await staff(film)).ticket.places[0], 1);
  assert.deepEqual((await host(film)).occupied, [1, 2]);
  const group = { ...plan, certificates: false, groupLimit: 3, price: 120, capacity: 4 };
  const groupId = (await host('create', group, 201)).id;
  await host(groupId, { op: 'publish', version: 1 });
  await one(groupId, { ...booking, places: [1, 1] }, 400);
  await one(groupId, { ...booking, places: [1, 2, 3, 4] }, 400);
  await one(groupId, { ...booking, places: [2, 1, 3] });
  assert.equal((await host(groupId)).pending, 3);
  await two(groupId, { ...booking, places: [3, 4] }, 409);
  await one(groupId, { ...booking, op: 'updateRegistration', places: [2] }, 409);
  expectedAmount = 36000;
  paid = false;
  await one(groupId, { op: 'checkout' });
  paid = true;
  await one(groupId, { op: 'refresh' });
  const pass = (await one(groupId)).ticket;
  assert.deepEqual(pass.places, [1, 2, 3]);
  assert.equal((await discover('order=popular'))[0].confirmed, 3);
  await host(groupId, { op: 'scan', code: pass.code });
  assert.equal((await host(groupId)).checked, 3);
  await host(groupId, { op: 'scan', code: pass.code }, 409);
  await removeAccount(await accounts.findOne({ _id: 'first@example.org' }));
  assert.equal(
    await db.collection('events').countDocuments({ 'guests.email': 'first@example.org' }),
    0
  );
  await removeAccount(await accounts.findOne({ _id: owner }));
  assert.equal((await fetch(view)).status, 404);
  assert.equal(await db.collection('events').countDocuments(), 0);
});
