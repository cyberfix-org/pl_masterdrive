import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { photoFolder, PHOTO_RE } from './cars';

/**
 * Zdjęcia aut z folderu danych scrapera: PHOTOS_DIR/<cars.folder>/photos/001.jpg
 * (w Dockerze katalog output scrapera zamontowany tylko do odczytu). Pomniejszone kopie
 * (WebP albo JPEG) trzymamy w PHOTO_CACHE_DIR.
 */
export const SZEROKOSCI = [480, 800, 1200, 1600] as const;
const ROOT = path.resolve(process.env.PHOTOS_DIR || '../pl_autorola_scraper/output');
const CACHE = path.resolve(process.env.PHOTO_CACHE_DIR || path.join(process.cwd(), '.cache', 'foto'));

const folderCache = new Map<number, { folder: string; photos: Set<string>; at: number }>();

async function source(id: number, file: string): Promise<string | null> {
  if (!PHOTO_RE.test(file)) return null;
  let hit = folderCache.get(id);
  if (!hit || Date.now() - hit.at > 10 * 60_000) {
    const row = await photoFolder(id);
    if (!row) return null;
    hit = { folder: row.folder, photos: new Set(row.photos), at: Date.now() };
    folderCache.set(id, hit);
    if (folderCache.size > 2000) folderCache.delete(folderCache.keys().next().value!);
  }
  if (!hit.photos.has(file)) return null;
  const full = path.resolve(ROOT, hit.folder, 'photos', file);
  // folder pochodzi z bazy – i tak pilnujemy, żeby nie wyjść poza katalog zdjęć
  if (!full.startsWith(ROOT + path.sep)) return null;
  return full;
}

/** Zastępnik, gdy auto jest w bazie, ale pliku zdjęcia nie ma na dysku (np. inny katalog danych). */
const PLACEHOLDER = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs><radialGradient id="g" cx="50%" cy="58%" r="70%"><stop offset="0" stop-color="#1c2026"/><stop offset="1" stop-color="#0b0c0f"/></radialGradient></defs><rect width="800" height="600" fill="url(#g)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(370 250)"><circle cx="30" cy="30" r="29" stroke="#c9a96e" stroke-opacity=".6"/><path d="M17 41V19.5l13 14 13-14V41" stroke="#ece8e1" stroke-opacity=".7" stroke-width="2"/></g><text x="400" y="350" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="15" letter-spacing="4" fill="#75726c">ZDJĘCIA WKRÓTCE</text></svg>`,
);

export async function photo(
  id: number,
  file: string,
  width: number,
  format: 'webp' | 'jpeg',
): Promise<{ body: Buffer; type: string; placeholder?: boolean } | null> {
  const src = await source(id, file);
  if (!src) return null;
  let srcStat;
  try {
    srcStat = await stat(src);
  } catch {
    return { body: PLACEHOLDER, type: 'image/svg+xml', placeholder: true };
  }
  const key = createHash('sha1').update(`${src}|${srcStat.mtimeMs}|${width}|${format}`).digest('hex');
  const cached = path.join(CACHE, key.slice(0, 2), `${key}.${format === 'webp' ? 'webp' : 'jpg'}`);
  const type = format === 'webp' ? 'image/webp' : 'image/jpeg';
  try {
    return { body: await readFile(cached), type };
  } catch {
    /* brak w pamięci podręcznej */
  }
  const img = sharp(src, { failOn: 'none' }).rotate().resize({ width, withoutEnlargement: true });
  const body = format === 'webp' ? await img.webp({ quality: 78, effort: 4 }).toBuffer() : await img.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  try {
    await mkdir(path.dirname(cached), { recursive: true });
    const tmp = `${cached}.${process.pid}.tmp`;
    await writeFile(tmp, body);
    await rename(tmp, cached);
  } catch (e) {
    console.warn('[foto] nie zapisano kopii:', (e as Error).message);
  }
  return { body, type };
}
