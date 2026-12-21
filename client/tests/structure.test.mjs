import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { initial } from '#shared/portfolio-defaults';
import { repo } from '../src/config/repository.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));

test('frontend compilation only uses shared API source files', () => {
  // Follow transitive and type-only imports too. A local server install can
  // otherwise hide an Express dependency that breaks a frontend-only build.
  const tsc = fileURLToPath(new URL('./bin/tsc', import.meta.resolve('typescript/package.json')));
  const output = execFileSync(process.execPath, [tsc, '-p', 'client', '--listFilesOnly'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024
  });
  const sources = output.split(/\r?\n/).map((file) => relative(root, file).split(sep).join('/'));
  assert.ok(sources.some((file) => file.startsWith('server/src/shared/')));
  const privateFiles = sources.filter(
    (file) => file.startsWith('server/src/') && !file.startsWith('server/src/shared/')
  );
  assert.deepEqual(privateFiles, []);
});

test('sample project and blog links point to existing repository files and directories', () => {
  for (const { url } of [...initial.projects, ...initial.blog]) {
    if (!url?.startsWith(repo + '/')) continue;
    const match = /^(blob|tree)\/main\/(.+)$/.exec(url.slice(repo.length + 1));
    if (!match) continue;
    const [, kind, path] = match;
    const target = statSync(new URL('../../' + path, import.meta.url), { throwIfNoEntry: false });
    assert.ok(kind === 'tree' ? target?.isDirectory() : target?.isFile(), url);
  }
});
