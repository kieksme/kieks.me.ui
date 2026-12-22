import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { packageDirs, planPublish, validateManifests } from './release-plan.mjs';

const TOKENS = '@kieksme/kieksme-tokens';
const pkg = (name, version, extra = {}) => ({ name, version, publishConfig: { access: 'public' }, ...extra });
const release = (overrides = {}) => ({
  root: { version: '0.5.0', private: true },
  catalog: { name: 'catalog', private: true, dependencies: { [TOKENS]: '0.3.0' } },
  manifests: [pkg(TOKENS, '0.3.0'), pkg('astro', '0.4.0', { dependencies: { [TOKENS]: '0.3.0' } }), pkg('email', '0.3.1', { devDependencies: { [TOKENS]: '0.3.0' } })],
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
    refName: `ui-v${root.version}`,
  });
});

test('packages may have different versions', () => {
  assert.doesNotThrow(() => validateManifests(release()));
});

test('dependents must use the exact released token version', () => {
  const manifests = [pkg(TOKENS, '0.4.0'), pkg('astro', '0.4.0', { dependencies: { [TOKENS]: '0.3.0' } })];
  assert.throws(() => validateManifests(release({ manifests })), /astro must depend on exactly/);
  assert.throws(() => validateManifests(release({ manifests: [pkg(TOKENS, '0.4.0')] })), /catalog must depend on exactly/);
});

test('private packages, public workspaces and wrong tags are rejected', () => {
  assert.throws(() => validateManifests(release({ manifests: [pkg(TOKENS, '0.3.0', { private: true })] })), /must be public/);
  assert.throws(() => validateManifests(release({ root: { version: '0.5.0' } })), /must remain private/);
  assert.throws(() => validateManifests(release({ refType: 'tag', refName: 'ui-v0.4.0' })), /expected ui-v0\.5\.0/);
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
