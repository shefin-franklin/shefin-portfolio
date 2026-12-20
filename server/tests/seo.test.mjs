import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initial } from '../dist/shared/portfolio-defaults.js';
import { publicDates } from '../dist/services/public-dates.js';
import { pageHead, snippet } from '../dist/shared/page-head.js';

test('public metadata uses the current profile and preserves topic-specific headings', () => {
  const profile = { ...initial, name: 'Example Author' };
  assert.match(pageHead(profile).title, /Example Author/);
  assert.match(pageHead(profile).description, /Example Author/);
  assert.notEqual(pageHead(profile, 'blog').description, pageHead(profile, 'projects').description);
  const item = { ...profile.blog[0], title: 'Testing search results', summary: 'A short summary.' };
  assert.deepEqual(pageHead(profile, 'blog', item), {
    title: 'Testing search results | Example Author',
    description: item.summary
  });
  const long = snippet('🧪'.repeat(170));
  assert.equal([...long].length, 160);
  assert.ok(long.endsWith('…'));
  assert.equal(snippet('Text\n with   extra space.'), 'Text with extra space.');
});

test('only published changes advance modification dates', () => {
  const at = new Date('2026-01-01T00:00:00Z');
  const before = structuredClone(initial);
  const edited = structuredClone(before);
  edited.blog[4].title = 'Changed older post';
  const path = '/blog/' + edited.blog[4].slug;
  const dates = publicDates(before, edited, {}, at);
  assert.deepEqual(dates, { '/blog': at.toISOString(), [path]: at.toISOString() });
  const draft = structuredClone(edited);
  draft.blog.unshift({ ...draft.blog[0], slug: 'new', published: false });
  assert.deepEqual(publicDates(edited, draft, dates, new Date()), dates);
  const scheduled = structuredClone(draft);
  scheduled.blog[0].published = true;
  scheduled.blog[0].publishAt = '2026-02-01T12:00:00.000Z';
  assert.deepEqual(publicDates(draft, scheduled, dates, at), dates);
  const published = structuredClone(scheduled);
  delete published.blog[0].publishAt;
  const now = new Date(scheduled.blog[0].publishAt);
  const next = publicDates(scheduled, published, dates, now);
  assert.equal(next['/blog/new'], now.toISOString());
  assert.equal(next['/'], now.toISOString());
  assert.equal(next[path], dates[path]);
  assert.equal(publicDates(published, draft, next, now)['/blog/new'], undefined);
});
