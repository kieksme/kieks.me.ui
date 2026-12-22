// Pure release rules, separate from npm and file access so that they can be tested.

/** Published packages in publish order: tokens first, because the Astro package depends on them. */
export const packageDirs = ['tokens', 'astro', 'email'];

const TOKENS = '@kieksme/kieksme-tokens';

/** All packages share the root version; the Git tag is that plain version (no prefix). */
export function validateManifests({ root, catalog, manifests, refType, refName }) {
  if (!root.private || !catalog.private) throw new Error('Workspace root and catalog must remain private');
  const tokens = manifests.find((manifest) => manifest.name === TOKENS);
  if (!tokens) throw new Error(`${TOKENS} is missing from the release`);
  if (!root.version) throw new Error('The root manifest needs an explicit version');
  for (const manifest of manifests) {
    if (manifest.private || manifest.publishConfig?.access !== 'public') throw new Error(`${manifest.name} must be public and set publishConfig.access to public`);
    if (manifest.version !== root.version) throw new Error(`${manifest.name} must share the root version ${root.version}, found ${manifest.version}`);
  }
  // Everything built in this workspace must use the token version that is released with it.
  for (const manifest of [...manifests, catalog]) {
    const range = manifest.dependencies?.[TOKENS] ?? manifest.devDependencies?.[TOKENS];
    if (range !== undefined && range !== tokens.version) throw new Error(`${manifest.name} must depend on exactly ${TOKENS}@${tokens.version}, found ${range}`);
  }
  if (refType === 'tag' && refName !== root.version) throw new Error(`Release tag must be the plain root version: expected ${root.version}, got ${refName}`);
}

/**
 * Decides what to publish before anything is written, so a problem with one package cannot leave a partial release.
 * `registry` maps a package name to its published versions ({ version: checksum }), or to null if the registry does not know the package.
 * `canCreate` is for registries that accept a new package from CI (GitHub Packages, unlike npm Trusted Publishing).
 */
export function planPublish(packs, registry, { canCreate = false } = {}) {
  const missing = packs.filter((pack) => registry[pack.name] === null).map((pack) => pack.name);
  if (missing.length > 0 && !canCreate) {
    throw new Error(`Not on npm yet: ${missing.join(', ')}. Trusted Publishing cannot create packages, so a maintainer must publish the first version once (docs/releases.md). Nothing was published.`);
  }
  return packs.map((pack) => {
    const versions = registry[pack.name] === null ? {} : registry[pack.name];
    if (!versions) throw new Error(`Unknown registry state for ${pack.name}. Nothing was published.`);
    const existing = versions[pack.version];
    if (existing !== undefined && existing !== pack.integrity) throw new Error(`${pack.name}@${pack.version} exists with different content; bump its version. Nothing was published.`);
    return { pack, action: existing === undefined ? 'publish' : 'skip' };
  });
}
