import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signInReturn, isEntryPath } from '#shared/bookmarks';
import { filterEntries } from '../src/features/portfolio/filter-entries.ts';

test('sign-in redirects accept only known local destinations and valid portfolio paths', () => {
  for (const path of [
    '/blog/dev-notes',
    '/projects/qr',
    '/auth/account',
    '/qr',
    '/tools/resume',
    '/url-shortener',
    '/blog?saved=1',
    '/projects?saved=1'
  ])
    assert.equal(signInReturn(path), path);
  for (const path of [
    null,
    ['/blog/dev'],
    'https://bad.test',
    '//bad.test',
    '/admin',
    '/blog/../admin',
    '/blog/%2f%2fbad.test',
    '/blog/test?next=//bad.test',
    '/blog/x#fragment',
    '/projects/b--c',
    '/blog/' + 'x'.repeat(101)
  ])
    assert.equal(signInReturn(path), '');
  assert.ok(!isEntryPath('/blog?saved=1'));
  assert.ok(!isEntryPath('/projects/one/two'));
});

const cards = [
  { slug: 'z', title: 'Zero', topics: ['React'], minutes: 4, summary: 'Design guide' },
  { slug: 'a', title: 'Alpha', topics: ['CSS'], minutes: 1, summary: 'Layout', date: '2025-12-09' },
  {
    slug: 'b',
    title: 'Beta',
    topics: ['React'],
    minutes: 2,
    summary: 'Design tools',
    date: '2026-01-01'
  }
];
const browse = (choices, section = 'blog') =>
  filterEntries(section, cards, new Set(['/blog/z', '/blog/b', '/blog/withdrawn', '/projects/a']), {
    q: '',
    tag: '',
    saved: '',
    sort: 'default',
    ...choices
  }).results.map((item) => item.slug);

test('saved filters follow publication, section, text and topic changes', () => {
  assert.deepEqual(browse({ saved: '1' }), ['z', 'b']);
  assert.deepEqual(browse({ saved: '1' }, 'projects'), ['a']);
  assert.deepEqual(browse({ saved: '1', tag: 'React', q: 'DESIGN  beta' }), ['b']);
  assert.deepEqual(browse({ saved: '1', tag: 'CSS' }), []);
  assert.deepEqual(browse({ saved: '1', tag: 'Removed' }), ['z', 'b']);
});

test('sorting preserves editorial order and places undated entries last', () => {
  assert.deepEqual(browse({ sort: 'newest' }), ['b', 'a', 'z']);
  assert.deepEqual(browse({ sort: 'title' }), ['a', 'b', 'z']);
  assert.deepEqual(browse({ sort: 'shortest', saved: '1' }), ['b', 'z']);
  assert.deepEqual(browse({ sort: 'shortest' }, 'projects'), ['z', 'a', 'b']);
  assert.deepEqual(browse({}), ['z', 'a', 'b']);
});

test('reading time, undated items and project link filters compose with search', () => {
  const rows = [
    { ...cards[0], minutes: 8, hasDemo: true },
    { ...cards[1], hasSource: true },
    cards[2]
  ];
  const select = (section, values) =>
    filterEntries(section, rows, new Set(), {
      q: '',
      tag: '',
      saved: '',
      sort: 'default',
      ...values
    }).results.map((row) => row.slug);
  assert.deepEqual(select('blog', { scope: 'quick', sort: 'longest' }), ['b', 'a']);
  assert.deepEqual(select('blog', { scope: 'long' }), ['z']);
  assert.deepEqual(select('blog', { sort: 'oldest' }), ['a', 'b', 'z']);
  assert.deepEqual(select('projects', { scope: 'demo', q: 'design' }), ['z']);
  assert.deepEqual(select('projects', { scope: 'github' }), ['a']);
});
