import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { packageDirs, planPublish, validateManifests } from './release-plan.mjs';

const TOKENS = '@kieksme/kieksme-tokens';
const VERSION = '0.5.0';
const pkg = (name, extra = {}) => ({ name, version: VERSION, publishConfig: { access: 'public' }, ...extra });
const release = (overrides = {}) => ({
  root: { version: VERSION, private: true },
  catalog: { name: 'catalog', private: true, dependencies: { [TOKENS]: VERSION } },
  manifests: [
    pkg(TOKENS),
    pkg('@kieksme/kieksme-astro', { dependencies: { [TOKENS]: VERSION } }),
    pkg('@kieksme/kieksme-email', { devDependencies: { [TOKENS]: VERSION } }),
  ],
  ...overrides,
});
const packs = [
  { name: 'a', version: '1.0.0', integrity: 'sha512-a' },
  { name: 'b', version: '2.0.0', integrity: 'sha512-b' },
];

test('the manifests in this repository can be released', async () => {
  const read = async (path) => JSON.parse(await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'));
  const root = await read('package.json');
  validateManifests({
    root,
    catalog: await read('apps/catalog/package.json'),
    manifests: await Promise.all(packageDirs.map((dir) => read(`packages/${dir}/package.json`))),
    refType: 'tag',
    refName: root.version,
  });
});

test('all packages share the root version', () => {
  assert.doesNotThrow(() => validateManifests(release()));
  assert.throws(
    () => validateManifests(release({ manifests: [pkg(TOKENS, { version: '0.4.0' })] })),
    /must share the root version 0\.5\.0/,
  );
});

test('dependents must use the exact released token version', () => {
  const manifests = [pkg(TOKENS), pkg('@kieksme/kieksme-astro', { dependencies: { [TOKENS]: '0.4.0' } })];
  assert.throws(() => validateManifests(release({ manifests })), /astro must depend on exactly/);
  assert.throws(() => validateManifests(release({ catalog: { name: 'catalog', private: true, dependencies: { [TOKENS]: '0.4.0' } } })), /catalog must depend on exactly/);
});

test('private packages, public workspaces and prefixed tags are rejected', () => {
  assert.throws(() => validateManifests(release({ manifests: [pkg(TOKENS, { private: true })] })), /must be public/);
  assert.throws(() => validateManifests(release({ root: { version: VERSION } })), /must remain private/);
  assert.throws(() => validateManifests(release({ refType: 'tag', refName: `ui-v${VERSION}` })), /expected 0\.5\.0/);
  assert.throws(() => validateManifests(release({ refType: 'tag', refName: `v${VERSION}` })), /expected 0\.5\.0/);
  assert.doesNotThrow(() => validateManifests(release({ refType: 'branch', refName: 'main' })));
});

test('new versions are published and identical ones are skipped', () => {
  const plan = planPublish(packs, { a: { '1.0.0': 'sha512-a' }, b: { '1.0.0': 'sha512-old' } });
  assert.deepEqual(plan.map(({ pack, action }) => [pack.name, action]), [['a', 'skip'], ['b', 'publish']]);
});

test('one bad package stops the whole release before publishing', () => {
  assert.throws(() => planPublish(packs, { a: {}, b: null }), /Not on npm yet: b\..*Nothing was published/);
  assert.throws(() => planPublish(packs, { a: {}, b: { '2.0.0': 'sha512-other' } }), /b@2\.0\.0 exists with different content/);
  assert.throws(() => planPublish(packs, { a: {} }), /Unknown registry state for b/);
});
