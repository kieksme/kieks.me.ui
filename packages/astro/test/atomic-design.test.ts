import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
/** Lowest level first: a component may only build on its own level or a lower one. */
const levels = ['atoms', 'molecules', 'organisms'];
const groups = ['components', 'website'];

const levelOf = (file: string): number => levels.indexOf(basename(dirname(file)));
const files = groups.flatMap((group) => globSync(`src/${group}/**/*.astro`, { cwd: root }));

test('every component belongs to exactly one atomic level', () => {
  assert.ok(files.length > 0);
  for (const file of files) {
    assert.match(file, /^src\/(components|website)\/(atoms|molecules|organisms)\/\w+\.astro$/);
  }
});

test('components never import from a higher level', () => {
  for (const file of files) {
    const source = readFileSync(join(root, file), 'utf8');
    for (const [, specifier] of source.matchAll(/from '(\.[^']+\.astro)'/g)) {
      const target = resolve(root, dirname(file), specifier);
      assert.ok(levelOf(target) >= 0, `${file} imports ${specifier} outside the atomic levels`);
      assert.ok(levelOf(target) <= levelOf(file), `${file} imports the higher-level ${specifier}`);
    }
  }
});

test('public import paths are complete and independent of the level', () => {
  const manifest: { exports: Record<string, string> } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const actual = Object.entries(manifest.exports).filter(([path]) => !path.endsWith('.css'));
  // Files starting with an underscore are internal.
  const expected = files
    .filter((file) => !basename(file).startsWith('_'))
    .map((file) => [`./${file.split('/')[1]}/${basename(file, '.astro')}`, `./${file}`]);
  assert.deepEqual(actual.sort(), expected.sort());
});

test('catalog stories sit in the level of their component', () => {
  const componentLevels = new Map(
    files.filter((file) => file.startsWith('src/components/')).map((file) => [basename(file, '.astro'), basename(dirname(file))]),
  );
  const stories = globSync('*/*.stories.ts', { cwd: join(root, '../../apps/catalog/src/stories') });
  assert.ok(stories.length > 0);
  for (const story of stories.filter((file) => levels.includes(dirname(file)))) {
    // "ButtonVariants" belongs to "Button"; stories that combine several components have no counterpart.
    const level = componentLevels.get(basename(story, '.stories.ts').replace(/Variants$/, ''));
    if (level) assert.equal(dirname(story), level, `${story} belongs in ${level}`);
  }
});
