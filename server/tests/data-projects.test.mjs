import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('Data projects respect existing drafts, revisions and deliberate deletions', async (t) => {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    ADMIN_EMAILS: 'owner@example.org',
    JWT_SECRET: randomUUID(),
    APP_ORIGIN: 'https://example.org',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/data_test_' + randomUUID().replaceAll('-', '')
  });
  const { db, connect, client } = await import('../dist/config/database.js');
  await connect();
  t.after(async () => {
    await db.dropDatabase();
    await client.close();
  });
  const { initial } = await import('../dist/shared/portfolio-defaults.js');
  const { csvEntry, splitEntry } = await import('../dist/shared/data-projects.js');
  const { load, collection, commit } = await import('../dist/services/portfolio-store.js');
  const { seedDataProjects, archiveLabProjects } =
    await import('../dist/services/seed-projects.js');
  const custom = { ...csvEntry, slug: 'private-csv', published: false, title: 'My edited draft' };
  await collection.insertOne({ ...initial, _id: 'site', revision: 7, projects: [custom] });
  await seedDataProjects();
  await seedDataProjects();
  const state = await load();
  assert.deepEqual(state.approved.projects, [splitEntry, custom]);
  assert.equal(state.approved.revision, 8);
  state.approved.projects.shift();
  assert.ok(await commit(state));
  await seedDataProjects();
  assert.deepEqual((await load()).approved.projects, [custom]);

  const { labProjects } = await import('../dist/shared/lab-projects.js');
  const draft = { ...labProjects[0], published: false };
  const edited = { ...labProjects[1], title: 'Custom project' };
  const projects = [custom, draft, edited, ...labProjects.slice(2)];
  await collection.updateOne({ _id: 'site' }, { $set: { labSeeded: true, projects } });
  await archiveLabProjects();
  const updated = await load();
  assert.deepEqual(updated.approved.projects, [
    custom,
    draft,
    edited,
    ...labProjects.slice(2).map((item) => ({ ...item, published: false }))
  ]);
  updated.approved.projects[3].published = true;
  assert.ok(await commit(updated));
  await archiveLabProjects();
  assert.deepEqual((await load()).approved.projects, updated.approved.projects);
});
