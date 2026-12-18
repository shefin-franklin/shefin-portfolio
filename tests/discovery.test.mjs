import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initial } from '../server/src/portfolio-defaults.ts';
import { discovery } from '../server/src/shared/discovery.ts';
import { renderLlms } from '../src/features/portfolio/llms.ts';

const origin = 'https://example.org';

test('the reader guide follows published custom slugs and the same order as the sitemap', () => {
  const project = {
    ...initial.projects[0],
    slug: 'custom-project',
    tags: 'TypeScript, CSS, TypeScript',
    content: 'Full project text'
  };
  const post = { ...initial.blog[0], slug: 'post-slug', date: '2026-01-20' };
  const draft = { ...post, published: false, slug: 'private', title: 'Hidden draft' };
  const future = {
    ...project,
    publishAt: '2999-01-01T00:00:00.000Z',
    slug: 'future',
    title: 'Scheduled release'
  };
  const site = {
    ...initial,
    name: 'Example Author',
    contactUrl: 'mailto:private@example.org',
    blog: [draft, post, future],
    projects: [future, project, draft, initial.projects[1]]
  };
  const index = discovery(site);
  const guide = renderLlms(origin, index);
  assert.ok(guide.startsWith('# Example Author\n\n> ' + site.bio));
  assert.ok(guide.includes(site.college) && guide.includes(site.degree));
  assert.match(guide, /TypeScript, CSS\)/);
  assert.match(guide, /2026-01-20/);
  assert.ok(
    guide.indexOf('/projects/custom-project') <
      guide.indexOf('/projects/' + initial.projects[1].slug)
  );
  for (const { path } of index.pages) assert.ok(guide.includes('](' + origin + path + ')'));
  assert.doesNotMatch(
    JSON.stringify(index) + guide,
    /Hidden draft|Scheduled release|Full project text|private@example|\/private|\/future/
  );
  project.published = false;
  assert.doesNotMatch(renderLlms(origin, discovery(site)), /custom-project/);
});

test('editable text cannot inject new sections, HTML or link targets', () => {
  const post = {
    ...initial.blog[0],
    title: 'A [title](https://wrong.example)\\',
    summary: 'Notes\n\n## Injected\r\n<script> & 🦉'
  };
  const guide = renderLlms(origin, discovery({ ...initial, projects: [], blog: [post] }));
  assert.doesNotMatch(guide, /\n## Injected|<script>|(?<!\\)\]\(https:\/\/wrong|\n## Projects/);
  assert.ok(guide.includes('](' + origin + '/blog/' + post.slug + ')'));
  assert.ok(guide.includes('🦉'));
});

test('older compact indexes still list posts and link to the project archive', () => {
  const { name, pages, posts } = discovery(initial);
  const legacy = {
    name,
    pages,
    posts: posts.map(({ path, title, summary }) => ({ path, title, summary }))
  };
  const guide = renderLlms(origin, legacy);
  assert.ok(guide.includes(origin + '/projects)'));
  assert.ok(guide.includes(origin + posts[0].path));
  assert.doesNotMatch(guide, /undefined|\n## Projects/);
});

test('guide reflects current profiles and page changes without exposing contact addresses', () => {
  const site = {
    ...initial,
    github: 'https://github.com/new-profile',
    linkedin: '',
    contactUrl: 'mailto:private@example.org',
    socialLinks: [{ label: 'Notes', url: 'https://example.org/writing(1)' }]
  };
  const path = '/projects/' + site.projects[0].slug;
  const stamp = '2026-01-01T11:30:00.000Z';
  const guide = renderLlms(origin, discovery(site, { [path]: stamp }));
  assert.ok(guide.includes('[GitHub](https://github.com/new-profile)'));
  assert.ok(guide.includes('writing%281%29'));
  assert.equal(guide.split('\n').filter((line) => line.includes(stamp)).length, 1);
  assert.ok(
    guide
      .split('\n')
      .find((line) => line.includes(stamp))
      .includes(path)
  );
  assert.doesNotMatch(guide, /private@example|LinkedIn/);
});
