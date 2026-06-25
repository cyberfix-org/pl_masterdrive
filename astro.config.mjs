// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import netlify from '@astrojs/netlify';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

/**
 * The deploy target controls which SSR adapter is used.
 *  - "node"    -> standalone Node server (Docker / Dokploy).        [default]
 *  - "netlify" -> Netlify Functions adapter.
 *
 * Set it through the DEPLOY_TARGET environment variable.
 */
const target = process.env.DEPLOY_TARGET ?? 'node';

const adapter = target === 'netlify' ? netlify() : node({ mode: 'standalone' });

const site = process.env.PUBLIC_SITE_URL || 'http://localhost:4321';

// https://astro.build
export default defineConfig({
  site,
  output: 'server',
  adapter,
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
