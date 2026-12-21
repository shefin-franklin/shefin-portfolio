import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { publishedEntries } from '../dist/services/published-entries.js';

test('storage and shared code stay independent of HTTP handlers', () => {
  const root = new URL('../src/', import.meta.url);
  for (const layer of ['config', 'lib', 'models', 'services', 'middleware', 'shared', 'schemas']) {
    const dir = new URL(layer + '/', root);
    for (const file of readdirSync(dir, { recursive: true })) {
      if (!file.endsWith('.ts')) continue;
      const source = new URL(file, dir);
      const imports = readFileSync(source, 'utf8').matchAll(
        /(?:from\s+|import\s*\(?\s*)['"](\.[^'"]+)['"]/g
      );
      for (const [, specifier] of imports) {
        const target = new URL(specifier, source);
        const message = layer + '/' + file + ' imports ' + specifier;
        assert.ok(target.href.startsWith(root.href), message);
        const dependency = target.href.slice(root.href.length).split('/')[0];
        assert.ok(!['controllers', 'routes', 'app.ts', 'index.ts'].includes(dependency), message);
        if (layer === 'shared') assert.equal(dependency, 'shared', message);
        if (layer === 'models')
          assert.ok(['models', 'shared', 'schemas', 'lib', 'types'].includes(dependency), message);
      }
    }
  }
});

test('legacy source links follow the client move without modifying saved content', () => {
  const repo = 'https://github.com/shefin-franklin/shefin-portfolio/';
  const original = repo + 'blob/main/src/app/layout.tsx#L1';
  const urls = [
    original,
    repo + 'tree/main/src/features/qr',
    repo + 'tree/main/client/src/features/qr',
    repo + 'blob/v1/src/app/layout.tsx',
    'https://github.com/other/project/tree/main/src/lib'
  ];
  const entries = urls.map((url) => Object.freeze({ url, published: true }));
  const now = Date.now();
  const published = publishedEntries(
    [
      ...entries,
      { url: original, published: false },
      { url: original, published: true, publishAt: new Date(now + 1000).toISOString() }
    ],
    now
  );
  assert.deepEqual(
    published.map((entry) => entry.url),
    [
      repo + 'blob/main/client/src/app/layout.tsx#L1',
      repo + 'tree/main/client/src/features/qr',
      ...urls.slice(2)
    ]
  );
  assert.equal(entries[0].url, original);
});
