// Mirrors the release tarballs that went to npmjs into GitHub Packages, byte for byte.
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { packageDirs, planPublish } from './release-plan.mjs';

export const GITHUB_REGISTRY = 'https://npm.pkg.github.com';

/** Only a confirmed 404 counts as a missing package; any other failure stops the release. */
async function publishedShasums(registry, name, token) {
  const response = await fetch(`${registry}/${name.replace('/', '%2f')}`, { headers: { authorization: `Bearer ${token}`, 'cache-control': 'no-cache' } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not safely determine the published versions of ${name}: HTTP ${response.status}`);
  const { versions = {} } = await response.json();
  return Object.fromEntries(Object.entries(versions).map(([version, { dist }]) => [version, dist.shasum]));
}

/** `manifests` are the released packages in publish order; their tarballs must already be in `releaseDir`. */
export async function publishToGitHub({ manifests, releaseDir, token, registry = GITHUB_REGISTRY }) {
  if (!token) throw new Error('NODE_AUTH_TOKEN is required to publish to GitHub Packages');
  const packs = await Promise.all(manifests.map(async ({ name, version }) => {
    const path = resolve(releaseDir, `${name.slice(1).replace('/', '-')}-${version}.tgz`);
    // GitHub Packages reliably reports a SHA-1 shasum, so that is what identifies the content here.
    return { name, version, path, integrity: createHash('sha1').update(await readFile(path)).digest('hex') };
  }));
  const published = Object.fromEntries(await Promise.all(packs.map(async ({ name }) => [name, await publishedShasums(registry, name, token)])));
  const plan = planPublish(packs, published, { canCreate: true });

  const config = await mkdtemp(join(tmpdir(), 'kieksme-npmrc-'));
  try {
    const userconfig = join(config, '.npmrc');
    // npm expands the variable itself, so the token is never written to disk.
    await writeFile(userconfig, `//${new URL(registry).host}/:_authToken=\${NODE_AUTH_TOKEN}\n`);
    for (const { pack, action } of plan) {
      if (action === 'skip') {
        console.log(`Verified existing identical ${pack.name}@${pack.version}; skipping`);
        continue;
      }
      // The command line wins over publishConfig.registry, which points to npmjs.
      const scope = pack.name.split('/')[0];
      const { stdout, stderr } = await promisify(execFile)(
        'npm',
        ['publish', pack.path, `--registry=${registry}`, `--${scope}:registry=${registry}`, '--provenance=false', `--userconfig=${userconfig}`],
        { env: { ...process.env, NODE_AUTH_TOKEN: token } },
      );
      process.stdout.write(stdout + stderr);
    }
  } finally {
    await rm(config, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const manifests = await Promise.all(packageDirs.map(async (dir) => JSON.parse(await readFile(`packages/${dir}/package.json`, 'utf8'))));
  await publishToGitHub({ manifests, releaseDir: process.env.RELEASE_DIR || '.release', token: process.env.NODE_AUTH_TOKEN });
}
