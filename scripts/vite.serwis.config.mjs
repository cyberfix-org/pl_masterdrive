// Serwis (scripts/serwis.ts) w jednym pliku .serwis/serwis.js – Vite rozwiązuje importy src/lib bez
// rozszerzeń i `?raw` (db/schema.sql); zależności z node_modules zostają zewnętrzne.
import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  logLevel: 'warn',
  build: { ssr: 'scripts/serwis.ts', outDir: '.serwis', emptyOutDir: true, target: 'node22' },
});
