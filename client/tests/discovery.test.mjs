import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initial } from '#shared/portfolio-defaults';
import { discovery } from '#shared/discovery';
import { publicPage } from '#shared/public-page';
import { renderEntry, renderLlms } from '../src/features/portfolio/seo/llms.ts';

import { previewAgent, card, previewHtml } from '../src/features/shortener/share.ts';

test('chat previews show only the hostname and point to versioned first-party artwork', () => {
  for (const agent of [
    'WhatsApp/2.24 Android',
    'facebookexternalhit/1.1',
    'meta-externalagent/1.1'
  ])
    assert.ok(previewAgent(agent));
  assert.equal(previewAgent('Mozilla/5.0 Mobile Safari/537.36'), false);
  const html = previewHtml(
    card(origin, 'sample', 'https://example.net/private?key=secret#fragment', 3)
  );
  assert.ok(html.includes('Open example.net'));
  assert.ok(html.includes(origin + '/share/link/sample?v=3'));
  assert.doesNotMatch(html, /private|secret|fragment/);
});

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
  assert.doesNotMatch(guide, /\/projects\/tools\/qr-code-generator/);
  assert.ok(guide.includes('](' + origin + '/qr)'));
  assert.ok(guide.includes('](' + origin + '/url-shortener)'));
  assert.doesNotMatch(guide, /\/url-shortener\//);
  assert.doesNotMatch(guide, /\/qr\/(links|text)/);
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
  assert.ok(guide.includes(origin + '/link-in-bio)'));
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

test('every published detail has an alternate and cites its canonical HTML source', () => {
  const stamp = '2026-12-01T10:00:00.000Z';
  const guide = renderLlms(origin, discovery(initial));
  for (const section of ['blog', 'projects']) {
    for (const item of initial[section]) {
      const url = origin + '/' + section + '/' + item.slug;
      assert.ok(guide.includes('[Markdown](' + url + '/index.md)'));
      const text = renderEntry(origin, publicPage(initial, section, item.slug, stamp));
      assert.ok(text.includes('](' + url + ')'));
      assert.ok(text.includes('By [' + initial.name + '](' + origin + '/)'));
      assert.ok(text.includes('Page updated ' + stamp));
      assert.doesNotMatch(text, /undefined|\[object Object\]/);
    }
  }
});

test('Markdown preserves paragraph boundaries and exposes only the requested work', () => {
  const project = {
    ...initial.projects[0],
    date: undefined,
    content: 'Intro\\n\\n## Extra\n\n<script>text</script>\n\n![img](https://other.example/)',
    url: 'https://user:password@example.org/',
    demo: 'https://example.org/demo(1)'
  };
  const site = { ...initial, projects: [project, { ...initial.projects[1], title: 'Other work' }] };
  const text = renderEntry(origin, publicPage(site, 'projects', project.slug));
  assert.ok(text.includes('Intro\n\n\\## Extra'));
  assert.ok(text.includes('[Live demo](https://example.org/demo%281%29)'));
  assert.doesNotMatch(text, /Other work|password|<script>|!\[img\]|\nPublished |\nPage updated /);
});

test('the QR project follows normal publishing, discovery and removal rules', () => {
  const path = '/projects/qr-code-generator';
  const site = structuredClone(initial);
  const index = discovery(site);
  assert.equal(index.pages.filter((item) => item.path === path).length, 1);
  const guide = renderLlms(origin, index);
  assert.equal(guide.split('](' + origin + path + ')').length, 2);
  const project = site.projects.find((entry) => entry.slug === 'qr-code-generator');
  assert.equal(project.demo, 'https://www.shefin.dev/qr');
  assert.equal(project.cover, 'qr');
  project.published = false;
  const hidden = renderLlms(origin, discovery(site));
  assert.ok(!hidden.includes(path));
  assert.ok(hidden.includes('](' + origin + '/qr)'));
});
