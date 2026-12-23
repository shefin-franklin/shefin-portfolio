import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initial } from '#shared/portfolio-defaults';
import { publicPage } from '#shared/public-page';
import { parseCards } from '../src/features/portfolio/page-response.ts';

test('compact HTTP pages match live cards, including optional fields and cover inputs', () => {
  for (const view of ['home', 'blog', 'projects']) {
    const stamp = view === 'home' ? undefined : '2026-01-01T00:00:00.000Z';
    const page = publicPage(initial, view, undefined, stamp);
    const parsed = parseCards(view, JSON.parse(JSON.stringify(page)));
    assert.deepEqual(parsed, page);
  }
});

test('list reads reject other routes, malformed card paths and unsafe profile URLs', () => {
  const page = publicPage(initial, 'blog');
  assert.throws(() => parseCards('projects', page));
  assert.throws(() => parseCards('home', page));
  assert.throws(() =>
    parseCards('blog', { ...page, items: [{ ...page.items[0], slug: '../admin' }] })
  );
  assert.throws(() =>
    parseCards('blog', {
      ...page,
      profile: { ...page.profile, links: [{ label: 'Example', url: 'javascript:void(0)' }] }
    })
  );
});
