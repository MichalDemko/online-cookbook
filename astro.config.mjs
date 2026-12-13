import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import site from './site.config.mjs';

const themeDir = fileURLToPath(new URL(`./themes/${site.theme}/`, import.meta.url));
if (!existsSync(themeDir)) throw new Error(`site.config.mjs: theme "${site.theme}" not found in themes/`);

export default defineConfig({
  site: site.site,
  base: site.base,
  trailingSlash: 'always',
  output: 'static',
  devToolbar: { enabled: false },
  vite: {
    resolve: { alias: { '@theme': themeDir } },
    server: { fs: { allow: ['.'] } },
  },
});
