// Ustawienia z pliku .env do process.env – bez nadpisywania tego, co już jest ustawione (np. w Dockerze).
// Używają go astro.config.mjs (strona czyta bazę i zdjęcia przy budowaniu) i serwis (scripts/serwis.ts).
import { readFileSync } from 'node:fs';

export function wczytajEnv(plik = '.env') {
  let tekst;
  try {
    tekst = readFileSync(plik, 'utf8');
  } catch {
    return;
  }
  for (const linia of tekst.split(/\r?\n/)) {
    const m = linia.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    let v = m[2];
    if (v.length >= 2 && v[0] === v.at(-1) && (v[0] === '"' || v[0] === "'")) v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, '');
    if (v) process.env[m[1]] = v;
  }
}
