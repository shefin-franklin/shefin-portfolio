import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db, accounts, sessions } from '../dist/config/database.js';
import { initial } from '../dist/shared/portfolio-defaults.js';
import { assignableRoles, changedEntries } from '../dist/shared/workflow.js';

process.env.ADMIN_EMAILS = 'owner@example.org';
const { teamRole } = await import('../dist/services/identity.js');
const user = (name, access) => ({
  email: name + '@example.org',
  owner: name,
  _id: name,
  version: 'original',
  emailVerifiedAt: new Date(),
  access
});
const writer = user('writer', 'Blog editor'),
  owner = user('owner');
test('only verified configured owners and explicit admins have dashboard access', () => {
  assert.deepEqual(assignableRoles, ['User', 'Admin']);
  for (const value of [
    undefined,
    'Member',
    'Manager',
    'Editor',
    'Team lead',
    'Projects editor',
    'Blog editor',
    'Owner',
    'unknown',
    'User'
  ])
    assert.equal(
      teamRole({ ...user('legacy', value), role: 'Admin', accessRequest: { access: 'Admin' } }),
      'User'
    );
  for (const admin of [owner, user('admin', 'Admin')]) {
    assert.equal(teamRole(admin), admin === owner ? 'Owner' : 'Admin');
    for (const invalid of [
      { emailVerifiedAt: undefined },
      { suspended: true },
      { invited: true },
      { appId: 'other' }
    ])
      assert.equal(teamRole({ ...admin, ...invalid }), 'User');
  }
});

test('legacy profiles keep the old LinkedIn address and primary contact links appear once', async () => {
  const { portfolioSchema, profileLinks } = await import('../dist/shared/portfolio-schema.js');
  const legacy = { ...initial };
  delete legacy.linkedin;
  delete legacy.socialLinks;
  const parsed = portfolioSchema.parse(legacy);
  assert.equal(parsed.linkedin, 'https://www.linkedin.com/in/shefin-franklin/');
  assert.deepEqual(parsed.socialLinks, []);
  assert.equal(
    portfolioSchema.parse({ ...legacy, linkedin: 'www.linkedin.com/in/test-name' }).linkedin,
    'https://www.linkedin.com/in/test-name/'
  );
  assert.deepEqual(profileLinks(parsed, 'https://linkedin.com/in/shefin-franklin?trk=share'), [
    { label: 'GitHub', url: parsed.github }
  ]);
  assert.deepEqual(profileLinks({ ...parsed, github: '', linkedin: '' }), []);
});

test('review changes ignore shifted rows and include edits and relative reordering', () => {
  const [a, b] = initial.blog;
  const added = { ...a, slug: 'just-added' };
  assert.deepEqual([...changedEntries([a, b], [added, a, b])], [added.slug]);
  assert.deepEqual([...changedEntries([a, b], [b])], []);
  assert.deepEqual([...changedEntries([a, b], [added, b, a])], [added.slug, b.slug, a.slug]);
  assert.deepEqual([...changedEntries([a, b], [{ ...b, title: 'New title' }])], [b.slug]);
});

async function call(handler, account, body, status = 200) {
  let actual = 200,
    result;
  await handler(
    { account, body, params: { id: 'new' } },
    {
      status(s) {
        actual = s;
        return this;
      },
      json(data) {
        result = data;
        return data;
      }
    }
  );
  assert.equal(actual, status, JSON.stringify(result).slice(0, 180));
  return result;
}

test('manual verification does not grant admin rights without email confirmation', async (t) => {
  const { manageAccount } = await import('../dist/controllers/accounts.js');
  const target = { ...user('new', 'Admin'), emailVerifiedAt: undefined };
  t.mock.method(accounts, 'findOne', async () => target);
  t.mock.method(accounts, 'updateOne', async (filter, update) => {
    assert.equal(filter.version, target.version);
    Object.assign(target, update.$set);
    return { matchedCount: 1 };
  });
  await call(
    manageAccount,
    owner,
    { action: 'verify', expectedEmail: 'previous@example.org' },
    409
  );
  await call(manageAccount, owner, { action: 'delete', expectedAccess: 'User' }, 409);
  await call(manageAccount, owner, { action: 'cancel' }, 409);
  assert.equal(target.approval, undefined);
  await call(manageAccount, owner, { action: 'verify' });
  assert.equal(target.approval.by, owner.email);
  assert.equal(teamRole(target), 'User');
  await call(manageAccount, owner, { action: 'verify' }, 409);
});

test('a demo code is time limited, stored hashed and only redeems once', async (t) => {
  let ticket;
  t.mock.method(db, 'collection', (name) => {
    assert.equal(name, 'demo_codes');
    return {
      insertOne: async (value) => {
        ticket = value;
      },
      findOneAndDelete: async (filter) => {
        const { _id: requested } = filter;
        const { _id: stored } = ticket ?? {};
        if (!ticket || requested !== stored || ticket.expires <= filter.expires.$gt) return null;
        const found = ticket;
        ticket = null;
        return found;
      }
    };
  });
  const { issueDemo, enterDemo } = await import('../dist/controllers/demo.js');
  const { code } = await call(issueDemo, owner);
  const { _id: stored } = ticket;
  assert.notEqual(code, stored);
  assert.deepEqual(await call(enterDemo, null, { code }), {
    blog: initial.blog,
    projects: initial.projects
  });
  await call(enterDemo, null, { code }, 401);
  const second = await call(issueDemo, owner);
  ticket.expires = new Date(0);
  await call(enterDemo, null, second, 401);
});

test('older entries use built-in covers and ignore retired image IDs', async () => {
  const { entrySchema } = await import('../dist/shared/portfolio-schema.js');
  const item = {
    ...initial.blog[0],
    cover: 'print-collaboration',
    coverImage: crypto.randomUUID()
  };
  assert.deepEqual(entrySchema.parse(item), { ...initial.blog[0], cover: 'workspace' });
  assert.equal(entrySchema.parse({ ...item, cover: 'studio' }).cover, 'code');
  assert.equal(entrySchema.safeParse({ ...item, cover: 'unknown' }).success, false);
});

test('entries with only an old upload fall back to automatic illustration', async () => {
  const { entrySchema } = await import('../dist/shared/portfolio-schema.js');
  const { cover, ...entry } = initial.projects[0];
  assert.ok(cover);
  assert.deepEqual(entrySchema.parse({ ...entry, coverImage: crypto.randomUUID() }), entry);
});

test('a sign-in superseded by a concurrent account update leaves sessions alone', async (t) => {
  const { signIn } = await import('../dist/services/session.js');
  t.mock.method(accounts, 'updateOne', async (filter) => {
    assert.equal(filter.version, writer.version);
    return { matchedCount: 0 };
  });
  t.mock.method(sessions, 'insertOne', assert.fail);
  t.mock.method(sessions, 'deleteOne', assert.fail);
  let status;
  await signIn(
    { cookies: { dashboard: 'existing' } },
    {
      status(code) {
        status = code;
        return this;
      },
      json() {}
    },
    writer
  );
  assert.equal(status, 401);
});

test('earlier submissions cannot rely on a pending deletion to stay below 1 MB', async () => {
  const { fitsPortfolio } = await import('../dist/services/portfolio-workflow.js');
  const entries = Array.from({ length: 11 }, (_, i) => ({
    ...initial.blog[0],
    slug: 'article-' + i,
    content: 'a'.repeat(50000)
  }));
  const site = { ...initial, blog: entries, projects: [] };
  const addition = { area: 'projects', proposed: { ...site, projects: entries } };
  const deletion = { area: 'blog', proposed: { ...site, blog: [] } };
  assert.equal(fitsPortfolio(site, [deletion]), true);
  assert.equal(fitsPortfolio(site, [addition, deletion]), false);
  assert.equal(fitsPortfolio(site, [deletion, addition]), false);
});

test('failed session replacement preserves the old session and cleans up unissued tokens', async (t) => {
  const { signIn } = await import('../dist/services/session.js');
  const req = { cookies: { dashboard: 'existing' }, get: () => undefined };
  const res = { locals: {}, cookie: assert.fail };
  t.mock.method(accounts, 'updateOne', async () => ({ matchedCount: 1 }));
  const insert = t.mock.method(sessions, 'insertOne', async () => {
    throw Error('insert failed');
  });
  const retire = t.mock.method(sessions, 'findOneAndDelete', async () => {
    throw Error('retire failed');
  });
  const cleanup = t.mock.method(sessions, 'deleteOne', async () => ({ deletedCount: 1 }));
  await assert.rejects(signIn(req, res, writer), /insert failed/);
  assert.equal(retire.mock.callCount(), 0);
  insert.mock.mockImplementation(async () => ({}));
  await assert.rejects(signIn(req, res, writer), /retire failed/);
  const { _id } = insert.mock.calls[1].arguments[0];
  assert.deepEqual(cleanup.mock.calls[0].arguments[0], { _id });
});
