// Renders the logo mark for emails. Only needed when the source SVG or the navy token changes.
// The navy background is baked in, so the mark stays legible when a client recolours the band.
import { fileURLToPath } from 'node:url';
import tokens from '@kieksme/kieksme-tokens' with { type: 'json' };
import sharp from 'sharp';

await sharp(fileURLToPath(new URL('../../astro/src/assets/logo-dark.svg', import.meta.url)))
  .resize(120, 120)
  .flatten({ background: tokens.brand['pop-navy'] })
  .png({ palette: true })
  .toFile(fileURLToPath(new URL('../assets/logo-mark.png', import.meta.url)));
