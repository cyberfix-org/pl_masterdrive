import { createHash } from 'node:crypto';
import { access, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp, { type Sharp } from 'sharp';
import { carsToPublish, photoFolders } from './cars';
import { MINIATUR, OG_SZEROKOSC, SZEROKOSCI } from './foto';

/**
 * Zdjęcia aut z folderu danych scrapera: PHOTOS_DIR/<cars.folder>/photos/001.jpg. Przy publikacji
 * robimy z nich pomniejszone kopie (WebP, a okładkę także JPEG do podglądu linków), które trafiają na
 * Netlify jako zwykłe pliki. Gotowe kopie trzymamy w PHOTO_CACHE_DIR, więc kolejne publikacje
 * przeliczają tylko nowe zdjęcia.
 */
const ROOT = path.resolve(process.env.PHOTOS_DIR || '../pl_autorola_scraper/output');
const CACHE = path.resolve(process.env.PHOTO_CACHE_DIR || path.join(process.cwd(), '.cache', 'foto'));

export interface Zdjecie {
  id: number;
  w: number;
  /** nazwa pliku w adresie, np. 001.webp */
  plik: string;
  /** pełna ścieżka oryginału */
  src: string;
  format: 'webp' | 'jpeg';
}

/** Wszystkie pliki zdjęć potrzebne opublikowanym stronom aut. */
export async function zdjeciaDoPublikacji(): Promise<Zdjecie[]> {
  const foldery = await photoFolders(await carsToPublish());
  const out: Zdjecie[] = [];
  for (const [id, { folder, photos }] of foldery) {
    photos.forEach((f, i) => {
      const src = path.resolve(ROOT, folder, 'photos', f);
      // folder pochodzi z bazy – i tak pilnujemy, żeby nie wyjść poza katalog zdjęć
      if (!src.startsWith(ROOT + path.sep)) return;
      const rdzen = f.replace(/\.jpe?g$/i, '');
      for (const w of SZEROKOSCI) {
        if (w === 480 && i >= MINIATUR) continue;
        out.push({ id, w, plik: `${rdzen}.webp`, src, format: 'webp' });
      }
      if (i === 0) out.push({ id, w: OG_SZEROKOSC, plik: `${rdzen}.jpg`, src, format: 'jpeg' });
    });
  }
  return out;
}

/** Zastępnik, gdy auto jest w bazie, ale pliku zdjęcia nie ma na dysku (np. inny katalog danych). */
const PLACEHOLDER = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs><radialGradient id="g" cx="50%" cy="58%" r="70%"><stop offset="0" stop-color="#1c2026"/><stop offset="1" stop-color="#0b0c0f"/></radialGradient></defs><rect width="800" height="600" fill="url(#g)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(370 250)"><circle cx="30" cy="30" r="29" stroke="#c9a96e" stroke-opacity=".6"/><path d="M17 41V19.5l13 14 13-14V41" stroke="#ece8e1" stroke-opacity=".7" stroke-width="2"/></g><text x="400" y="350" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="15" letter-spacing="4" fill="#75726c">ZDJĘCIA WKRÓTCE</text></svg>`,
);

const kodowanie = (img: Sharp, format: 'webp' | 'jpeg') =>
  format === 'webp' ? img.webp({ quality: 74, effort: 4 }).toBuffer() : img.jpeg({ quality: 80, mozjpeg: true }).toBuffer();

/** Pomniejszone zdjęcie (z pamięci podręcznej albo świeżo przeliczone). */
export async function photo(src: string, width: number, format: 'webp' | 'jpeg'): Promise<Buffer> {
  let srcStat;
  try {
    srcStat = await stat(src);
  } catch {
    console.warn('[foto] brak pliku, wstawiam zastępnik:', src);
    return kodowanie(sharp(PLACEHOLDER).resize({ width }), format);
  }
  const key = createHash('sha1').update(`${src}|${srcStat.mtimeMs}|${width}|${format}`).digest('hex');
  const cached = path.join(CACHE, key.slice(0, 2), `${key}.${format === 'webp' ? 'webp' : 'jpg'}`);
  try {
    await access(cached);
    return await readFile(cached);
  } catch {
    /* brak w pamięci podręcznej */
  }
  const body = await kodowanie(sharp(src, { failOn: 'none' }).rotate().resize({ width, withoutEnlargement: true }), format);
  try {
    await mkdir(path.dirname(cached), { recursive: true });
    const tmp = `${cached}.${process.pid}.tmp`;
    await writeFile(tmp, body);
    await rename(tmp, cached);
  } catch (e) {
    console.warn('[foto] nie zapisano kopii:', (e as Error).message);
  }
  return body;
}
