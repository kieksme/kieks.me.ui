// Renders the logo mark for emails. Only needed when the source SVG changes.
// The background stays transparent, so no box shows up when a client recolours or removes the band.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

await sharp(fileURLToPath(new URL('../../astro/src/assets/logo-dark.svg', import.meta.url)))
  .resize(120, 120)
  .png({ palette: true })
  .toFile(fileURLToPath(new URL('../assets/logo-mark.png', import.meta.url)));
