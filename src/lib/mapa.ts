import { query } from './db';
import { KRAJE } from './format';

/**
 * Dane do mapy w hero: skąd jadą auta. Każda trasa to region aukcji (z pola lokalizacji Autoroli,
 * np. „DK, Østjylland”) z liczbą aut i najbliższym końcem. Regiony Danii, Austrii i Niemiec mają
 * przybliżone współrzędne; dla pozostałych punktem startu jest stolica (dla Niemiec – środek kraju).
 */

export interface Trasa {
  /** kod kraju ISO 3166-1 alfa-2 */
  k: string;
  /** region z aukcji albo null, gdy punktem jest stolica/środek kraju */
  r: string | null;
  /** [lon, lat] */
  ll: [number, number];
  /** liczba aut */
  a: number;
  /** najbliższy koniec aukcji (ISO) – tylko gdy aukcje trwają */
  e: string | null;
}

export interface MapaAukcji {
  /** teraz – trwające aukcje; ostatnio – nic nie trwa, pokazujemy ostatnie 30 dni; brak – pusta baza */
  tryb: 'teraz' | 'ostatnio' | 'brak';
  trasy: Trasa[];
}

const norm = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}]/gu, '');

// [lon, lat] – środki regionów (landsdele w Danii, kraje związkowe w Austrii i Niemczech)
const REGIONY_ZRODLO: Record<string, Record<string, [number, number]>> = {
  DK: {
    København: [12.57, 55.68], 'Byen København': [12.57, 55.68], 'Københavns omegn': [12.42, 55.7],
    Storkøbenhavn: [12.5, 55.7], Nordsjælland: [12.35, 55.95], Bornholm: [14.92, 55.13],
    Østsjælland: [12.15, 55.5], 'Vest- og Sydsjælland': [11.6, 55.4], 'Midt- & Sydsjælland': [11.8, 55.35],
    Sydsjælland: [11.75, 55.23], Vestsjælland: [11.4, 55.55], Sjælland: [11.85, 55.45],
    'Lolland-Falster': [11.75, 54.75], Fyn: [10.4, 55.33], Sydjylland: [9.2, 55.45],
    Sønderjylland: [9.3, 55.1], Østjylland: [9.95, 56.05], Vestjylland: [8.7, 56.15],
    Midtjylland: [9.4, 56.25], Nordjylland: [9.95, 57.05],
  },
  AT: {
    Wien: [16.37, 48.21], Niederösterreich: [15.7, 48.25], Oberösterreich: [14.05, 48.15],
    Steiermark: [15.1, 47.25], Tirol: [11.4, 47.25], Kärnten: [13.95, 46.75], Salzburg: [13.2, 47.4],
    Vorarlberg: [9.85, 47.25], Burgenland: [16.5, 47.55],
  },
  DE: {
    'Baden-Württemberg': [9.0, 48.6], Bayern: [11.45, 48.85], Berlin: [13.4, 52.52], Brandenburg: [13.06, 52.4],
    Bremen: [8.8, 53.08], Hamburg: [10.0, 53.55], Hessen: [9.0, 50.6], 'Mecklenburg-Vorpommern': [12.4, 53.8],
    Niedersachsen: [9.3, 52.7], 'Nordrhein-Westfalen': [7.5, 51.45], 'Rheinland-Pfalz': [7.4, 49.9],
    Saarland: [6.95, 49.4], Sachsen: [13.3, 51.0], 'Sachsen-Anhalt': [11.7, 51.95],
    'Schleswig-Holstein': [9.75, 54.2], Thüringen: [11.0, 50.9],
  },
};
const REGIONY = new Map<string, [number, number]>(
  Object.entries(REGIONY_ZRODLO).flatMap(([kod, r]) => Object.entries(r).map(([n, ll]) => [`${kod}|${norm(n)}`, ll] as const)),
);

// punkt kraju, gdy regionu nie znamy: stolica (Niemcy – środek kraju, bo aukcje są w całym kraju)
const KRAJ_PUNKT: Record<string, [number, number]> = {
  AL: [19.82, 41.33], AT: [16.37, 48.21], BA: [18.41, 43.86], BE: [4.35, 50.85], BG: [23.32, 42.7],
  BY: [27.56, 53.9], CH: [7.45, 46.95], CY: [33.38, 35.17], CZ: [14.42, 50.08], DE: [10.45, 51.16],
  DK: [12.57, 55.68], EE: [24.75, 59.44], ES: [-3.7, 40.42], FI: [24.94, 60.17], FR: [2.35, 48.86],
  GB: [-0.13, 51.51], GR: [23.73, 37.98], HR: [15.98, 45.81], HU: [19.04, 47.5], IE: [-6.26, 53.35],
  IS: [-21.94, 64.15], IT: [12.5, 41.9], LI: [9.52, 47.14], LT: [25.28, 54.69], LU: [6.13, 49.61],
  LV: [24.11, 56.95], MD: [28.86, 47.01], ME: [19.26, 42.44], MK: [21.43, 42.0], MT: [14.51, 35.9],
  NL: [4.9, 52.37], NO: [10.75, 59.91], PL: [21.01, 52.23], PT: [-9.14, 38.72], RO: [26.1, 44.43],
  RS: [20.46, 44.82], SE: [18.07, 59.33], SI: [14.51, 46.06], SK: [17.11, 48.15], TR: [28.98, 41.01],
  UA: [30.52, 50.45],
};

export function punktRegionu(kod: string, region: string | null): { ll: [number, number]; r: string | null } | null {
  const reg = region ? REGIONY.get(`${kod}|${norm(region)}`) : undefined;
  if (reg) return { ll: reg, r: region };
  const kraj = KRAJ_PUNKT[kod];
  return kraj ? { ll: kraj, r: null } : null;
}

export interface WierszMapy {
  country: string | null;
  location: string | null;
  live: number;
  koniec: Date | null;
  wszystkie: number;
}

export const MAKS_TRAS = 16;

/** Wiersze z bazy (kraj × lokalizacja) → trasy na mapę. Czysta funkcja – testowana. */
export function zbudujTrasy(rows: WierszMapy[]): MapaAukcji {
  const teraz = rows.some((r) => r.live > 0);
  const tryb: MapaAukcji['tryb'] = teraz ? 'teraz' : rows.length ? 'ostatnio' : 'brak';
  const merged = new Map<string, Trasa>();
  for (const row of rows) {
    const a = teraz ? row.live : row.wszystkie;
    if (a <= 0) continue;
    const loc = (row.location || '').trim();
    const m = /^([A-Z]{2})\s*,\s*(.*)$/.exec(loc);
    const kod = m?.[1] ?? (row.country ? KRAJE[row.country]?.kod : undefined);
    if (!kod) continue;
    const punkt = punktRegionu(kod, m ? m[2] || null : loc || null);
    if (!punkt) continue;
    const key = `${kod}|${punkt.ll.join(',')}`;
    const e = teraz && row.koniec ? row.koniec.toISOString() : null;
    const prev = merged.get(key);
    if (prev) {
      prev.a += a;
      if (e && (!prev.e || e < prev.e)) prev.e = e;
    } else {
      merged.set(key, { k: kod, r: punkt.r, ll: punkt.ll, a, e });
    }
  }
  const trasy = [...merged.values()].sort((x, y) => y.a - x.a || x.k.localeCompare(y.k)).slice(0, MAKS_TRAS);
  return { tryb: trasy.length ? tryb : 'brak', trasy };
}

export async function mapaAukcji(): Promise<MapaAukcji> {
  const rows = await query<{ country: string | null; location: string | null; live: string; koniec: Date | null; wszystkie: string }>(
    `select country, location,
            count(*) filter (where live) as live,
            min(ends_at) filter (where live) as koniec,
            count(*) as wszystkie
     from web.cars
     where live or ends_at > now() - interval '30 days'
     group by country, location`,
  );
  return zbudujTrasy(rows.map((r) => ({ ...r, live: Number(r.live), wszystkie: Number(r.wszystkie) })));
}
