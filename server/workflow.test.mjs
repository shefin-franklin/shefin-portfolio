import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db, accounts } from './dist/config/database.js';
import { initial } from './dist/portfolio-defaults.js';
import { canEdit, mayReview, visibleSite } from './dist/workflow.js';

process.env.ADMIN_EMAILS = 'owner@example.org';
const { teamRole } = await import('./dist/services/identity.js');
const user = (name, access) => ({
  email: name + '@example.org',
  owner: name,
  _id: name,
  version: 'original',
  emailVerifiedAt: new Date(),
  access
});
const lead = user('lead', 'Team lead'),
  manager = user('manager', 'Manager'),
  writer = user('writer', 'Blog editor'),
  owner = user('owner');
test('job titles, unverified, suspended and application accounts do not grant team privileges', () => {
  assert.equal(teamRole({ ...user('guest'), role: 'Manager' }), 'Member');
  for (const bad of [
    { appId: 'app' },
    { suspended: true },
    { invited: true },
    { emailVerifiedAt: undefined }
  ]) {
    assert.equal(teamRole({ ...owner, ...bad }), 'Member');
    assert.equal(teamRole({ ...lead, ...bad }), 'Member');
  }
  assert.equal(teamRole(owner), 'Owner');
  assert.equal(canEdit('Projects editor', 'blog'), false);
  assert.equal(canEdit('Editor', 'profile'), false);
  assert.equal(canEdit('Admin', 'profile'), true);
  assert.deepEqual(visibleSite(initial, 'Blog editor').projects, []);
});

test('reviewers cannot approve their own requests, grants or both stages', () => {
  const request = { author: writer.email };
  assert.equal(mayReview('Team lead', writer.email, request), false);
  assert.equal(mayReview('Team lead', lead.email, request, lead.email), false);
  assert.equal(mayReview('Manager', manager.email, request), false);
  assert.equal(mayReview('Manager', lead.email, { ...request, lead: lead.email }), false);
  assert.equal(mayReview('Owner', owner.email, request), true);
  assert.equal(mayReview('Admin', manager.email, request, manager.email), false);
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

// Exercise the real controllers against an isolated, revision-checked document.
test('publication, returns, re-edits, access grants and withdrawals', async (t) => {
  let document;
  const people = [owner, lead, manager, writer, user('new')];
  const storage = {
    findOne: async () => structuredClone(document),
    replaceOne: async (filter, value) => {
      if (filter.revision !== (document?.revision ?? 0)) return { matchedCount: 0 };
      document = structuredClone(value);
      return { matchedCount: 1 };
    }
  };
  t.mock.method(db, 'collection', (name) => {
    assert.equal(name, 'portfolio');
    return storage;
  });
  t.mock.method(accounts, 'findOne', async (q) =>
    people.find((p) =>
      q.email
        ? p.email === q.email
        : q.owner
          ? p.owner === q.owner
          : q.access
            ? p.access === q.access
            : p.accessRequest?.id === q['accessRequest.id']
    )
  );
  t.mock.method(accounts, 'updateOne', async (q, update) => {
    const person = people.find((p) => p.owner === q.owner);
    Object.assign(person, update.$set);
    for (const field of Object.keys(update.$unset ?? {})) delete person[field];
    return { matchedCount: 1 };
  });
  const { savePortfolio, readPortfolio, publishedPortfolio, decide } =
    await import('./dist/controllers/portfolio.js');
  const { manageAccount } = await import('./dist/controllers/accounts.js');
  const review = (who, id, status = 200, action = 'approve') =>
    call(decide, who, { id, action, note: 'Improve the summary' }, status);
  const live = () => call(publishedPortfolio);
  const current = await call(readPortfolio, writer);
  await call(savePortfolio, writer, { ...current, name: 'Changed' }, 403);
  await call(savePortfolio, writer, { ...current, projects: initial.projects }, 403);
  await call(savePortfolio, lead, current, 403);
  const post = { ...current.blog[0], title: 'Pending', cover: 'tiles' };
  const unchanged = await call(savePortfolio, writer, current);
  assert.equal(unchanged.revision, current.revision);
  assert.equal(document, undefined);
  const staged = await call(savePortfolio, writer, { ...current, blog: [post] });
  assert.equal(staged.locked.blog, undefined);
  const other = user('second', 'Blog editor');
  const locked = await call(readPortfolio, other);
  assert.equal(locked.locked.blog, writer.email);
  await call(savePortfolio, other, { ...locked, blog: [] }, 409);
  const tooLarge = Array.from({ length: 21 }, (_, index) => ({
    ...post,
    slug: 'large-' + index,
    content: 'a'.repeat(50000)
  }));
  await call(savePortfolio, writer, { ...staged, blog: tooLarge }, 413);
  assert.equal(document.revision, staged.revision);
  assert.deepEqual(staged.pending.blog, [post.slug]);
  assert.deepEqual((await live()).blog, initial.blog);
  assert.equal('submissions' in (await live()), false);
  await call(savePortfolio, writer, current, 409);
  const first = document.submissions[0].id;
  await review(manager, first, 403);
  await review(lead, first);
  const stale = document.submissions[0].id;
  await call(savePortfolio, writer, staged, 409);
  const edited = await call(savePortfolio, writer, {
    ...(await call(readPortfolio, writer)),
    blog: [{ ...post, title: 'Revised' }]
  });
  await review(manager, stale, 409);
  await review(lead, document.submissions[0].id, 200, 'return');
  await review(lead, document.submissions[0].id, 403);
  await call(savePortfolio, writer, { ...edited, revision: document.revision, blog: [post] });
  await review(lead, document.submissions[0].id);
  assert.deepEqual((await live()).blog, initial.blog);
  lead.suspended = true;
  await review(manager, document.submissions[0].id, 409);
  lead.suspended = false;
  await review(manager, document.submissions[0].id);
  assert.deepEqual((await live()).blog, [post]);
  assert.deepEqual((await live()).projects, initial.projects);
  await call(savePortfolio, writer, { ...(await call(readPortfolio, writer)), blog: [] });
  await review(writer, document.submissions[0].id, 200, 'withdraw');
  assert.deepEqual((await live()).blog, [post]);
  const admin = user('admin', 'Admin');
  const concurrent = await call(readPortfolio, writer);
  await call(savePortfolio, writer, { ...concurrent, blog: [] });
  const profile = await call(readPortfolio, owner);
  assert.deepEqual(profile.blog, [post]);
  await call(savePortfolio, owner, { ...profile, name: 'Revised profile' });
  assert.equal((await live()).name, 'Revised profile');
  assert.deepEqual((await live()).blog, [post]);
  const view = await call(readPortfolio, admin);
  assert.equal(view.direct, true);
  const changed = { ...view, blog: [{ ...post, cover: 'cloud', coverVariant: 7 }] };
  await call(savePortfolio, admin, changed, 409);
  await call(savePortfolio, admin, { ...changed, supersede: view.conflicts.blog });
  assert.deepEqual((await live()).blog, changed.blog);
  assert.equal(document.submissions.length, 0);
  await call(savePortfolio, writer, { ...(await call(readPortfolio, writer)), blog: [] });
  await review(admin, document.submissions[0].id);
  assert.deepEqual((await live()).blog, []);
  const target = people.at(-1);
  const assign = (access) =>
    call(manageAccount, owner, { action: 'edit', name: 'New person', email: target.email, access });
  await assign('Admin');
  assert.equal(teamRole(target), 'Admin');
  assert.notEqual(target.version, 'original');
  assert.equal(target.grantedBy, owner.email);
  assert.equal(target.accessRequest, undefined);
  await call(manageAccount, admin, {
    action: 'edit',
    name: 'New person',
    email: target.email,
    access: 'Projects editor'
  });
  assert.equal(teamRole(target), 'Projects editor');
  assert.equal(target.grantedBy, admin.email);
  await assign('Member');
  assert.equal(teamRole(target), 'Member');
});

test('manual verification records staff approval without granting an unconfirmed team role', async (t) => {
  const { manageAccount } = await import('./dist/controllers/accounts.js');
  const target = { ...user('new', 'Editor'), emailVerifiedAt: undefined };
  t.mock.method(accounts, 'findOne', async () => target);
  t.mock.method(accounts, 'updateOne', async (filter, update) => {
    assert.equal(filter.version, target.version);
    Object.assign(target, update.$set);
    return { matchedCount: 1 };
  });
  await call(manageAccount, manager, { action: 'delete' }, 403);
  await call(
    manageAccount,
    manager,
    { action: 'verify', expectedEmail: 'previous@example.org' },
    409
  );
  await call(manageAccount, owner, { action: 'delete', expectedAccess: 'Member' }, 409);
  await call(manageAccount, owner, { action: 'cancel' }, 409);
  assert.equal(target.approval, undefined);
  await call(manageAccount, manager, { action: 'verify' });
  assert.equal(target.approval.by, manager.email);
  assert.equal(teamRole(target), 'Member');
  await call(manageAccount, manager, { action: 'verify' }, 409);
  target.access = 'Admin';
  await call(manageAccount, manager, { action: 'reset' }, 403);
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
        if (!ticket || filter._id !== ticket._id || ticket.expires <= filter.expires.$gt)
          return null;
        const found = ticket;
        ticket = null;
        return found;
      }
    };
  });
  const { issueDemo, enterDemo } = await import('./dist/controllers/demo.js');
  const { code } = await call(issueDemo, manager);
  assert.notEqual(code, ticket._id);
  assert.deepEqual(await call(enterDemo, null, { code }), {
    blog: initial.blog,
    projects: initial.projects
  });
  await call(enterDemo, null, { code }, 401);
  const second = await call(issueDemo, owner);
  ticket.expires = new Date(0);
  await call(enterDemo, null, second, 401);
});

test('AI batches request three landscape JPEG covers and reject incomplete results', async () => {
  const { images } = await import('./dist/controllers/covers.js');
  const context = { section: 'projects', title: 'Ocean', summary: 'Tides', content: 'Moon phases' };
  const reply = (count) => async (url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.n, 3);
    assert.match(request.prompt, /Ocean.*Tides.*Moon phases/);
    assert.equal(request.output_format, 'jpeg');
    return Response.json({ data: Array(count).fill({ b64_json: '/9j/test' }) });
  };
  assert.equal((await images(context, 'test', reply(3))).length, 3);
  await assert.rejects(images(context, 'test', reply(1)));
});

test('unpublished images stay private and expired or unrelated choices cannot be retained', async (t) => {
  const { serveCover, keepCovers } = await import('./dist/controllers/covers.js');
  const id = crypto.randomUUID();
  let published = false,
    pins = 0;
  const images = {
    findOne: async (filter) => {
      assert.equal(filter._id, id);
      assert.ok(filter.$or[1].expires.$gt instanceof Date);
      return { jpeg: '/9j/test', section: 'blog', owner: 'writer' };
    },
    countDocuments: async (filter) => {
      assert.ok(filter.$or[1].expires.$gt instanceof Date);
      return filter.owner === 'writer' && filter.section === 'blog' && filter._id.$in.includes(id)
        ? 1
        : 0;
    },
    updateMany: async () => {
      pins++;
      return { matchedCount: 1 };
    }
  };
  t.mock.method(db, 'collection', (name) =>
    name === 'cover_art'
      ? images
      : {
          findOne: async (query) => {
            assert.equal(query.$or[0].blog.$elemMatch.coverImage, id);
            assert.equal(query.$or[0].blog.$elemMatch.published, true);
            return published ? { _id: 'site' } : null;
          }
        }
  );
  const request = { params: { id }, cookies: {} };
  const response = {
    sendStatus(status) {
      return status;
    },
    type() {
      return this;
    },
    set() {
      return this;
    },
    send(body) {
      this.body = body;
    }
  };
  assert.equal(await serveCover(request, response), 404);
  published = true;
  await serveCover(request, response);
  assert.ok(Buffer.isBuffer(response.body));
  published = false;
  assert.equal(await serveCover(request, response), 404);
  assert.equal(await keepCovers([id], 'other', 'blog'), false);
  assert.equal(await keepCovers([id], 'writer', 'projects'), false);
  assert.equal(await keepCovers([id, crypto.randomUUID()], 'writer', 'blog'), false);
  assert.equal(pins, 0);
  assert.equal(await keepCovers([id, id], 'writer', 'blog'), true);
  assert.equal(pins, 1);
});
