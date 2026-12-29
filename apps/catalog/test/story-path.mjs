import { globSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const kebabCase = (name) => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

/** Astrobook derives story URLs from the file location, so tests stay valid when a component moves to a different folder. */
const paths = new Map(globSync('src/stories/**/*.stories.ts', { cwd }).map((file) => {
  const name = kebabCase(basename(file, '.stories.ts'));
  return [name, `${dirname(file)}/${name}`];
}));

export function storyPath(kind) {
  const path = paths.get(kind);
  if (!path) throw new Error(`No story file for "${kind}"`);
  return path;
}
