import { defineConfig } from 'astro/config';
import astrobook from 'astrobook';
export default defineConfig({ site: process.env.CATALOG_SITE || 'https://ui.kieks.me', base: process.env.CATALOG_BASE || '/', integrations: [astrobook({
 title: 'kieks.me.ui',
 head: './src/components/CatalogHead.astro',
 home: './src/components/CatalogHome.astro',
 css: ['../../packages/tokens/dist/tokens.css', '../../packages/astro/src/styles.css'],
 homeContent: { title: 'kieks.me UI', subtitle: 'Gemeinsame Bausteine. Eine Marke.', version: { label: 'v0.2.0' }, repo: { href: 'https://github.com/kieksme/kieks.me.ui', label: 'Repository' } },
})] });
