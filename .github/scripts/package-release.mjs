import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { packageDirs, planPublish, validateManifests } from './release-plan.mjs';

const REGISTRY = 'https://registry.npmjs.org';
const publish = process.argv.includes('--publish');
const output = resolve(process.env.RELEASE_DIR || '.release');
await mkdir(output, { recursive: true });

const readManifest = async (path) => JSON.parse(await readFile(path, 'utf8'));
const manifests = await Promise.all(packageDirs.map((dir) => readManifest(`packages/${dir}/package.json`)));
validateManifests({
  root: await readManifest('package.json'),
  catalog: await readManifest('apps/catalog/package.json'),
  manifests,
  refType: process.env.GITHUB_REF_TYPE,
  refName: process.env.GITHUB_REF_NAME,
});

const packs = manifests.map(({ name }) => {
  const [pack] = JSON.parse(execFileSync('npm', ['pack', `--workspace=${name}`, '--json', '--pack-destination', output], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
  console.log(`${pack.name}@${pack.version}: ${pack.files.length} packed files`);
  return pack;
});

/** Only a confirmed 404 counts as a missing package; any other failure stops the release. */
async function publishedVersions(name) {
  const response = await fetch(`${REGISTRY}/${name.replace('/', '%2f')}`, { headers: { accept: 'application/json', 'cache-control': 'no-cache' } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not safely determine the published versions of ${name}: HTTP ${response.status}`);
  const { versions = {} } = await response.json();
  return Object.fromEntries(Object.entries(versions).map(([version, { dist }]) => [version, dist.integrity]));
}

if (!publish) {
  console.log(`Prepared packages only in ${output}; no registry write requested.`);
} else {
  const registry = Object.fromEntries(await Promise.all(packs.map(async ({ name }) => [name, await publishedVersions(name)])));
  for (const { pack, action } of planPublish(packs, registry)) {
    if (action === 'skip') {
      console.log(`Verified existing identical ${pack.name}@${pack.version}; skipping`);
      continue;
    }
    execFileSync('npm', ['publish', resolve(output, pack.filename), '--access=public', '--provenance', `--registry=${REGISTRY}`], { stdio: 'inherit' });
  }
}
