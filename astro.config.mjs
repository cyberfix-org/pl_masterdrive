// @ts-check
import { defineConfig } from 'astro/config';
import { wczytajEnv } from './scripts/env.mjs';

// Strona jest statyczna (Netlify): przy budowaniu czyta aukcje z bazy scrapera (DATABASE_URL) i zdjęcia
// z jego katalogu output (PHOTOS_DIR). Ustawienia z .env, jeśli nie są już ustawione (np. w Dockerze).
wczytajEnv();

// Adres strony (linki w e-mailach, canonical, sitemap). W produkcji: https://masterdrive.eu
const site = process.env.SITE_URL || 'http://localhost:4321';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'never',
  // /aukcje -> aukcje.html (Netlify serwuje bez ukośnika na końcu i bez przekierowań)
  // CSS (ok. 14 KB na stronę) w <style> w HTML-u: bez 4–5 osobnych plików blokujących pierwsze
  // wyświetlenie (Core Web Vitals); CSP dostaje ich hashe automatycznie
  build: { format: 'file', inlineStylesheets: 'always', concurrency: 4 },
  security: {
    csp: {
      // frame-ancestors działa tylko w nagłówku – jest w netlify.toml
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ],
    },
  },
  vite: { build: { assetsInlineLimit: 0 } },
});
