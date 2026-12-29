import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
/** Lowest level first: a component may only build on its own level or a lower one. */
const levels = ['atoms', 'molecules', 'organisms'];
const components = 'src/components';
const levelOf = (file: string): number => levels.indexOf(relative(components, file).split('/')[0]);
const files = globSync('src/**/*.astro', { cwd: root });

test('every component belongs to exactly one atomic level', () => {
  assert.ok(files.length > 0);
  for (const file of files) {
    assert.match(file, /^src\/components\/(atoms|molecules|organisms)\/(?:[a-z-]+\/)?\w+\.astro$/);
  }
});

test('components never import from a higher level', () => {
  for (const file of files) {
    const source = readFileSync(join(root, file), 'utf8');
    for (const [, specifier] of source.matchAll(/from '(\.[^']+\.astro)'/g)) {
      const target = relative(root, resolve(root, dirname(file), specifier));
      assert.ok(files.includes(target) && levelOf(target) >= 0, `${file} imports ${specifier} outside the atomic levels`);
      assert.ok(levelOf(target) <= levelOf(file), `${file} imports the higher-level ${specifier}`);
    }
  }
});

test('public import paths are complete and independent of the level', () => {
  const manifest: { exports: Record<string, string> } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const actual = Object.entries(manifest.exports).filter(([path]) => path.startsWith('./components/'));
  // Files starting with an underscore are internal.
  const expected = files
    .filter((file) => !basename(file).startsWith('_'))
    .map((file) => [`./components/${basename(file, '.astro')}`, `./${file}`]);
  assert.deepEqual(actual.sort(), expected.sort());
});

test('catalog stories share the level and family of their component', () => {
  const componentFolders = new Map(
    files.map((file) => [basename(file, '.astro'), relative(components, dirname(file))]),
  );
  const stories = globSync('**/*.stories.ts', { cwd: join(root, '../../apps/catalog/src/stories') });
  assert.ok(stories.length > 0);
  for (const story of stories) {
    const folder = dirname(story);
    if (folder === 'checks') continue;
    assert.ok(levels.includes(folder.split('/')[0]), `${story} belongs in an atomic level`);
    const name = basename(story, '.stories.ts').replace(/(?:Variants|Controls)$/, '');
    const expected = componentFolders.get(name === 'IconButtons' ? 'Button' : name);
    if (expected) assert.equal(folder, expected, `${story} belongs in ${expected}`);
  }
});
