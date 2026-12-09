// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

// Adres strony (linki w e-mailach, canonical, sitemap). W produkcji: https://masterdrive.eu
const site = process.env.SITE_URL || 'http://localhost:4321';

export default defineConfig({
  site,
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  trailingSlash: 'never',
  // Formularze sprawdzamy sami w src/middleware.ts: Astro odrzuca POST bez nagłówka Origin, a tak
  // wysyłają jednoklikowe wypisanie z newslettera (List-Unsubscribe-Post) Gmail i Outlook.
  security: {
    checkOrigin: false,
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ],
    },
  },
  build: { inlineStylesheets: 'auto' },
  server: { host: true },
  vite: { build: { assetsInlineLimit: 0 } },
});
