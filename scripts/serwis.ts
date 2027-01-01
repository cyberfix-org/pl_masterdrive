/**
 * Serwis MasterDrive na komputerze z bazą i zdjęciami scrapera (w Dockerze: usługa „serwis”):
 *   - co ZGLOSZENIA_CO s przenosi zgłoszenia z formularzy Netlify do bazy (src/lib/zgloszenia.ts),
 *   - o godzinach PUBLIKACJA_O buduje stronę z aktualnych danych i publikuje ją na Netlify
 *     (najpierw czeka, aż skończy się trwający przebieg scrapera).
 *
 *   node .serwis/serwis.js              serwis (działa cały czas)
 *   node .serwis/serwis.js publikuj     jedna publikacja teraz  (npm run publikuj)
 *   node .serwis/serwis.js zgloszenia   jeden przebieg zgłoszeń (npm run zgloszenia)
 *
 * Każda publikacja produkcyjna zużywa kredyty Netlify (NETLIFY.md) – stąd PUBLIKACJA_CO_DNI
 * i miesięczny limit PUBLIKACJA_LIMIT_MIESIAC.
 */
import './env-wczytaj.mjs';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { query, zamknijBaze } from '../src/lib/db';
import { sekretCaptcha } from '../src/lib/captcha';
import { NetlifyApi } from '../src/lib/netlify';
import { synchronizuj } from '../src/lib/zgloszenia';

const ROOT = process.cwd();
const STAN = path.resolve(process.env.STAN_DIR || path.join(ROOT, '.cache'), 'publikacje.json');
const STREFA = process.env.TZ || 'Europe/Warsaw';
const liczba = (v: string | undefined, dom: number) => (v && Number.isFinite(Number(v)) ? Number(v) : dom);
const GODZINY = (process.env.PUBLIKACJA_O ?? '08:00')
  .split(/[,\s]+/)
  .filter((g) => /^\d{1,2}:\d{2}$/.test(g))
  .map((g) => g.padStart(5, '0'))
  .sort();
const CO_DNI = Math.max(1, liczba(process.env.PUBLIKACJA_CO_DNI, 1));
const LIMIT = liczba(process.env.PUBLIKACJA_LIMIT_MIESIAC, 31);
const MIN_AUT = liczba(process.env.PUBLIKACJA_MIN_AUT, 1);
const ZGLOSZENIA_CO = Math.max(15, liczba(process.env.ZGLOSZENIA_CO, 60));
const WERSJA = process.env.WERSJA || '';

const log = (tekst: string) => console.log(`${new Date().toISOString()} ${tekst}`);

// ------------------------------------------------------------------ stan publikacji

interface Publikacja {
  kiedy: string;
  wersja: string;
  ok: boolean;
  opis: string;
  url?: string;
}
interface Stan {
  publikacje: Publikacja[];
  /** ostatni termin z planu („2026-12-14 08:00”), który został już obsłużony */
  termin?: string;
}

async function stan(): Promise<Stan> {
  try {
    return JSON.parse(await readFile(STAN, 'utf8'));
  } catch {
    return { publikacje: [] };
  }
}
async function zapisz(s: Stan): Promise<void> {
  s.publikacje = s.publikacje.slice(-200);
  await mkdir(path.dirname(STAN), { recursive: true });
  await writeFile(STAN, JSON.stringify(s, null, 2));
}

/** Data, godzina i numer dnia w strefie czasowej firmy (niezależnie od strefy kontenera). */
function teraz(d = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: STREFA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const data = `${p.year}-${p.month}-${p.day}`;
  return { data, godz: `${p.hour}:${p.minute}`, miesiac: data.slice(0, 7), dzien: Math.floor(Date.parse(`${data}T00:00:00Z`) / 86_400_000) };
}

// ------------------------------------------------------------------ publikacja

function uruchom(cmd: string, args: string[], { przechwyc = false } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: ROOT, env: process.env, stdio: ['ignore', przechwyc ? 'pipe' : 'inherit', 'inherit'] });
    let out = '';
    p.stdout?.on('data', (b) => (out += b));
    p.on('error', reject);
    p.on('close', (kod) => (kod === 0 ? resolve(out) : reject(new Error(`${path.basename(cmd)} ${args[0]}: kod wyjścia ${kod}`))));
  });
}
const bin = (nazwa: string) => path.join(ROOT, 'node_modules', '.bin', nazwa);

async function aktywneAuta(): Promise<number> {
  const [r] = await query<{ ile: string }>(`select count(*) as ile from web.cars where live`);
  return Number(r.ile);
}

/** Czy scraper właśnie zbiera aukcje (wtedy publikacja z planu czeka na koniec przebiegu). */
async function scraperPracuje(): Promise<boolean> {
  try {
    const r = await query(`select 1 from public.runs where finished_at is null and started_at > now() - interval '6 hours' limit 1`);
    return r.length > 0;
  } catch {
    return false;
  }
}

export async function publikuj(powod: string): Promise<Publikacja> {
  const s = await stan();
  const start = Date.now();
  const wpis: Publikacja = { kiedy: new Date().toISOString(), wersja: WERSJA, ok: false, opis: powod };
  try {
    if (!process.env.NETLIFY_AUTH_TOKEN || !process.env.NETLIFY_SITE_ID) throw new Error('Ustaw NETLIFY_AUTH_TOKEN i NETLIFY_SITE_ID (NETLIFY.md)');
    const ile = await aktywneAuta();
    if (ile < MIN_AUT) throw new Error(`na trwających aukcjach jest ${ile} aut (minimum PUBLIKACJA_MIN_AUT=${MIN_AUT}) – nie publikuję, sprawdź scraper`);
    log(`[publikacja] ${powod}: buduję stronę (${ile} aut)…`);
    await uruchom(bin('astro'), ['build']);
    // sekret CAPTCHA dla funkcji /api/captcha – z .env serwisu, żeby obie strony miały ten sam
    const sekret = sekretCaptcha();
    if (sekret) await NetlifyApi.zEnv().ustawZmienna('ALTCHA_SECRET', sekret);
    else log('[publikacja] bez ALTCHA_SECRET – formularze bez CAPTCHA');
    log('[publikacja] wysyłam na Netlify…');
    const out = await uruchom(
      bin('netlify'),
      ['deploy', '--prod', '--no-build', '--dir', 'dist', '--functions', 'netlify/functions', '--message', `${powod} · ${ile} aut`, '--json'],
      { przechwyc: true },
    );
    let wynik: { url?: string; deploy_url?: string } = {};
    try {
      wynik = JSON.parse(out.slice(out.indexOf('{')));
    } catch {
      /* starsze CLI mogą dopisać tekst – adres i tak jest w logu Netlify */
    }
    wpis.ok = true;
    wpis.url = wynik.url || wynik.deploy_url;
    wpis.opis = `${powod} · ${ile} aut`;
    log(`[publikacja] gotowe w ${Math.round((Date.now() - start) / 1000)} s: ${wpis.url ?? 'zobacz app.netlify.com'}`);
  } catch (e) {
    wpis.opis = `${powod}: ${(e as Error).message}`;
    log(`[publikacja] BŁĄD – ${wpis.opis}`);
  }
  s.publikacje.push(wpis);
  await zapisz(s);
  return wpis;
}

// ------------------------------------------------------------------ zgłoszenia

async function zgloszenia(api: NetlifyApi): Promise<void> {
  const w = await synchronizuj(api, log);
  if (w.przyjete || w.pominiete || w.bledy) log(`[zgłoszenia] przyjęte ${w.przyjete}, pominięte ${w.pominiete}, błędy ${w.bledy}`);
}

// ------------------------------------------------------------------ serwis

async function serwis(): Promise<void> {
  const api = NetlifyApi.zEnv();
  log(
    `[serwis] zgłoszenia co ${ZGLOSZENIA_CO} s; publikacja ${GODZINY.length ? `o ${GODZINY.join(', ')} (${STREFA}), co ${CO_DNI} dni, najwyżej ${LIMIT} w miesiącu` : 'tylko ręcznie (PUBLIKACJA_O puste)'}`,
  );
  let zajety = false;
  let ostatnieZgloszenia = 0;
  let czekamNaScraper = false;

  const krok = async () => {
    if (zajety) return;
    zajety = true;
    try {
      if (Date.now() - ostatnieZgloszenia >= ZGLOSZENIA_CO * 1000) {
        ostatnieZgloszenia = Date.now();
        await zgloszenia(api).catch((e) => log(`[zgłoszenia] ${(e as Error).message}`));
      }

      const s = await stan();
      const t = teraz();
      const udane = s.publikacje.filter((p) => p.ok);

      // nowa wersja strony (obraz zbudowany z nowego kodu) – publikujemy od razu
      if (WERSJA && process.env.PUBLIKUJ_PO_ZMIANIE !== '0' && udane.at(-1)?.wersja !== WERSJA) {
        const proby = s.publikacje.filter((p) => p.wersja === WERSJA && !p.ok && Date.now() - Date.parse(p.kiedy) < 30 * 60_000);
        if (!proby.length) {
          await publikuj(`nowa wersja ${WERSJA.slice(0, 7)}`);
          return;
        }
      }

      // termin z planu, który już minął dziś, a nie był obsłużony (także po restarcie komputera)
      const termin = GODZINY.filter((g) => g <= t.godz)
        .map((g) => `${t.data} ${g}`)
        .at(-1);
      if (!termin || (s.termin && s.termin >= termin)) return;
      if (t.dzien % CO_DNI !== 0) {
        await zapisz({ ...s, termin });
        return;
      }
      const wMiesiacu = udane.filter((p) => teraz(new Date(p.kiedy)).miesiac === t.miesiac).length;
      if (wMiesiacu >= LIMIT) {
        log(`[publikacja] pomijam ${termin}: limit ${LIMIT} publikacji w miesiącu (PUBLIKACJA_LIMIT_MIESIAC)`);
        await zapisz({ ...s, termin });
        return;
      }
      if (await scraperPracuje()) {
        if (!czekamNaScraper) log(`[publikacja] ${termin}: scraper jeszcze zbiera aukcje – czekam`);
        czekamNaScraper = true;
        return;
      }
      czekamNaScraper = false;
      // nieudana publikacja: kolejna próba po 20 min, najwyżej 3 razy na termin
      const proby = s.publikacje.filter((p) => p.opis.startsWith(`plan ${termin}`));
      if (proby.length && Date.now() - Date.parse(proby.at(-1)!.kiedy) < 20 * 60_000) return;
      const wpis = await publikuj(`plan ${termin}`);
      if (wpis.ok || proby.length + 1 >= 3) await zapisz({ ...(await stan()), termin });
    } catch (e) {
      log(`[serwis] ${(e as Error).message}`);
    } finally {
      zajety = false;
    }
  };

  await krok();
  setInterval(krok, 30_000);
  const stop = async () => {
    log('[serwis] koniec');
    await zamknijBaze().catch(() => {});
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

const polecenie = process.argv[2] || 'serwis';
try {
  if (polecenie === 'publikuj') {
    const w = await publikuj('ręcznie');
    await zamknijBaze();
    process.exit(w.ok ? 0 : 1);
  } else if (polecenie === 'zgloszenia') {
    await zgloszenia(NetlifyApi.zEnv());
    await zamknijBaze();
  } else if (polecenie === 'serwis') {
    await serwis();
  } else {
    console.error('Użycie: serwis.js [serwis|publikuj|zgloszenia]');
    process.exit(2);
  }
} catch (e) {
  console.error(`BŁĄD: ${(e as Error).message}`);
  process.exit(1);
}
