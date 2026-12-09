import { query } from './db';
import { NA_STRONE } from './config';
import { kodKraju, ladnie, paliwo, rozliczenie, skrzynia, slug, osobowe } from './format';

/** Wiersz widoku web.cars (db/schema.sql). */
interface Row {
  id: string | number;
  auction_id: string | number;
  auction_title: string | null;
  brand: string | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  title: string;
  year: number | null;
  first_registration: string | null;
  mileage_km: number | null;
  fuel: string | null;
  transmission: string | null;
  power_kw: number | null;
  engine_cc: number | null;
  country: string | null;
  location: string | null;
  category: string | null;
  color: string | null;
  ends_at: Date | null;
  sold: boolean;
  gone: boolean;
  first_seen_at: Date;
  buy_now: boolean;
  has_bids: boolean;
  reserve_met: boolean | null;
  price_pln: number | null;
  price_kind: 'kup-teraz' | 'oferta' | 'start';
  photo_count: number;
  cover: string | null;
  cover2: string | null;
  live: boolean;
  total?: string | number;
}

export interface Car {
  id: number;
  href: string;
  brand: string;
  model: string;
  name: string;
  trim: string;
  year: number | null;
  firstRegistration: string | null;
  mileageKm: number | null;
  fuel: string;
  gearbox: string;
  gearboxFull: string;
  powerKw: number | null;
  powerKm: number | null;
  engineCc: number | null;
  country: string;
  countryCode: string;
  location: string;
  color: string;
  endsAt: Date | null;
  live: boolean;
  sold: boolean;
  price: { kind: Row['price_kind']; pln: number | null; label: string; belowReserve: boolean };
  vat: { krotko: string; opis: string };
  passenger: boolean;
  photoCount: number;
  cover: string | null;
  cover2: string | null;
  auctionTitle: string;
}

const ETYKIETA_CENY = { 'kup-teraz': 'Kup teraz', oferta: 'Aktualna oferta', start: 'Cena wywoławcza' } as const;

export const PHOTO_RE = /^\d{3}\.jpe?g$/i;
const zdjecie = (name: string | null): string | null => (name && PHOTO_RE.test(name) ? name : null);

function toCar(r: Row): Car {
  const id = Number(r.id);
  const brand = ladnie(r.brand || r.make || '');
  const model = ladnie(r.model || '');
  const name = [brand, model].filter(Boolean).join(' ') || ladnie(r.title);
  return {
    id,
    href: `/aukcje/${id}-${slug(name || 'auto')}`,
    brand,
    model,
    name,
    trim: ladnie(r.trim || ''),
    year: r.year,
    firstRegistration: r.first_registration,
    mileageKm: r.mileage_km,
    fuel: paliwo(r.fuel),
    gearbox: skrzynia(r.transmission),
    gearboxFull: r.transmission || '',
    powerKw: r.power_kw,
    powerKm: r.power_kw ? Math.round(r.power_kw * 1.35962) : null,
    engineCc: r.engine_cc,
    country: r.country || '',
    countryCode: kodKraju(r.country),
    location: r.location || '',
    color: r.color || '',
    endsAt: r.ends_at,
    live: r.live,
    sold: r.sold,
    price: {
      kind: r.price_kind,
      pln: r.price_pln,
      label: ETYKIETA_CENY[r.price_kind],
      // przy licytacji poniżej ceny minimalnej sprzedającego cena końcowa będzie wyższa
      belowReserve: r.price_kind !== 'kup-teraz' && r.reserve_met === false,
    },
    vat: rozliczenie(r.category),
    passenger: osobowe(r.category),
    photoCount: r.photo_count,
    cover: zdjecie(r.cover),
    cover2: zdjecie(r.cover2),
    auctionTitle: r.auction_title || '',
  };
}

// ------------------------------------------------------------------ filtry listy

export const SORTY = {
  koniec: { label: 'Kończące się najwcześniej', sql: 'ends_at asc, id' },
  nowe: { label: 'Najnowsze', sql: 'first_seen_at desc, id desc' },
  'cena-rosnaco': { label: 'Cena: od najniższej', sql: 'price_pln asc nulls last, id' },
  'cena-malejaco': { label: 'Cena: od najwyższej', sql: 'price_pln desc nulls last, id' },
  rocznik: { label: 'Rocznik: od najnowszych', sql: 'year desc nulls last, id' },
  przebieg: { label: 'Przebieg: od najmniejszego', sql: 'mileage_km asc nulls last, id' },
} as const;
export type Sort = keyof typeof SORTY;

export interface Filters {
  marka?: string;
  model?: string;
  paliwo?: string;
  kraj?: string;
  rocznikOd?: number;
  rocznikDo?: number;
  cenaDo?: number;
  przebiegDo?: number;
  szukaj?: string;
  rodzaj?: 'osobowe' | 'dostawcze';
  sort: Sort;
  strona: number;
}

const int = (v: string | null, min: number, max: number): number | undefined => {
  if (!v) return undefined;
  const n = Number(v.replace(/[\s ]/g, ''));
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};
const txt = (v: string | null, max = 60): string | undefined => {
  const t = v?.trim();
  return t ? t.slice(0, max) : undefined;
};

export function parseFilters(p: URLSearchParams): Filters {
  const sort = p.get('sort');
  const rodzaj = p.get('rodzaj');
  return {
    marka: txt(p.get('marka')),
    model: txt(p.get('model')),
    paliwo: txt(p.get('paliwo'), 30),
    kraj: txt(p.get('kraj'), 30),
    rocznikOd: int(p.get('od'), 1950, 2100),
    rocznikDo: int(p.get('do'), 1950, 2100),
    cenaDo: int(p.get('cena'), 1, 100_000_000),
    przebiegDo: int(p.get('przebieg'), 1, 10_000_000),
    szukaj: txt(p.get('q'), 80),
    rodzaj: rodzaj === 'osobowe' || rodzaj === 'dostawcze' ? rodzaj : undefined,
    sort: sort && sort in SORTY ? (sort as Sort) : 'koniec',
    strona: int(p.get('strona'), 1, 10_000) ?? 1,
  };
}

/** Warunki SQL dla filtrów (wartości jako parametry, nigdy w tekście zapytania). */
export function whereFor(f: Partial<Filters>): { sql: string; params: unknown[] } {
  const w = ['live'];
  const params: unknown[] = [];
  const add = (cond: (n: string) => string, v: unknown) => {
    params.push(v);
    w.push(cond(`$${params.length}`));
  };
  if (f.marka) add((n) => `lower(brand) = lower(web.brand(${n}))`, f.marka);
  if (f.model) add((n) => `lower(model) = lower(${n})`, f.model);
  if (f.paliwo) {
    const map: Record<string, string> = {
      Elektryczny: "fuel ilike '%elektr%'",
      Hybryda: "fuel ilike '%hybr%'",
      Diesel: "fuel ilike '%diesel%'",
      Benzyna: "(fuel ilike '%benz%' or fuel ilike 'petrol%')",
    };
    if (map[f.paliwo]) w.push(map[f.paliwo]);
  }
  if (f.kraj) add((n) => `country = ${n}`, f.kraj);
  if (f.rocznikOd) add((n) => `year >= ${n}`, f.rocznikOd);
  if (f.rocznikDo) add((n) => `year <= ${n}`, f.rocznikDo);
  if (f.cenaDo) add((n) => `price_pln <= ${n}`, f.cenaDo);
  if (f.przebiegDo) add((n) => `mileage_km <= ${n}`, f.przebiegDo);
  if (f.rodzaj === 'osobowe') w.push("coalesce(category, '') !~* 'ciężarow|transportow'");
  if (f.rodzaj === 'dostawcze') w.push("coalesce(category, '') ~* 'ciężarow|transportow'");
  if (f.szukaj) {
    for (const word of f.szukaj.split(/\s+/).slice(0, 5)) {
      add((n) => `concat_ws(' ', brand, make, model, trim, title) ilike ${n}`, `%${word.replace(/[%_\\]/g, '\\$&')}%`);
    }
  }
  return { sql: w.join(' and '), params };
}

export async function searchCars(f: Filters): Promise<{ cars: Car[]; total: number; pages: number }> {
  const { sql, params } = whereFor(f);
  const offset = (f.strona - 1) * NA_STRONE;
  const rows = await query<Row>(
    `select *, count(*) over () as total from web.cars where ${sql}
     order by ${SORTY[f.sort].sql} limit ${NA_STRONE} offset ${offset}`,
    params,
  );
  const total = rows.length ? Number(rows[0].total) : 0;
  return { cars: rows.map(toCar), total, pages: Math.max(1, Math.ceil(total / NA_STRONE)) };
}

export async function endingSoon(limit = 8): Promise<Car[]> {
  return (await query<Row>(`select * from web.cars where live order by ends_at asc, id limit $1`, [limit])).map(toCar);
}

export async function recentlyEnded(limit = 8): Promise<Car[]> {
  return (
    await query<Row>(
      `select * from web.cars where not live and ends_at > now() - interval '14 days' and folder is not null
       order by ends_at desc limit $1`,
      [limit],
    )
  ).map(toCar);
}

export async function similarCars(car: Car, limit = 4): Promise<Car[]> {
  return (
    await query<Row>(
      `select * from web.cars where live and id <> $1
       order by (lower(brand) = lower($2) and lower(model) = lower($3)) desc, (lower(brand) = lower($2)) desc,
                abs(coalesce(price_pln, 0) - coalesce($4::int, 0)), ends_at
       limit $5`,
      [car.id, car.brand, car.model, car.price.pln, limit],
    )
  ).map(toCar);
}

// ------------------------------------------------------------------ szczegóły auta

export interface Damage {
  miejsce: string;
  typ: string;
  ocena: string;
}

export interface CarDetail extends Car {
  specs: { sekcja: string; pola: { nazwa: string; wartosc: string }[] }[];
  equipment: string[];
  damages: Damage[];
  drivable: string;
  keys: string;
  serviceBook: boolean | null;
  lastService: string;
  body: string;
  seats: string;
  drive: string;
  doors: number | null;
  description: string;
  photos: string[];
}

/** Sekcje danych z Autoroli, które pokazujemy (bez rejestracji i numeru podwozia). */
const SEKCJE: Record<string, string> = {
  'Dane podstawowe': 'Dane podstawowe',
  Silnik: 'Silnik i napęd',
  Zewnątrz: 'Nadwozie',
  Wewnątrz: 'Wnętrze',
  'Konserwacja i utrzymanie w należytym stanie': 'Serwis',
};
const UKRYTE_POLA = /numer podwozia|numer rejestracyjny|vin|registration/i;
const NAZWY_POL: Record<string, string> = {
  Transmission: 'Skrzynia biegów',
  Dimensions: 'Wymiary',
  'Seat material': 'Materiał siedzeń',
  'Z której strony znajduje się kierownica': 'Kierownica',
};

/**
 * „Miejscowość: Światła tylne prawe, Typ: Dziura, Zaawansowanie: Kategoria: Potrzebna wymiana, …; …”
 * -> [{miejsce, typ, ocena}]. Tekst z Autoroli jest automatycznie tłumaczony, stąd „Miejscowość”
 * zamiast „Miejsce”.
 */
export function parseDamages(text: string | undefined): { damages: Damage[]; drivable: string; keys: string } {
  const out = { damages: [] as Damage[], drivable: '', keys: '' };
  if (!text) return out;
  const klucze = /(?:^|,\s*)(Miejscowość|Typ|Zaawansowanie|Status|Zdjęcia|Rozmiar|Opis stanu opon):\s*/g;
  for (const item of text.split(/;\s*(?=Miejscowość:|Typ:)/)) {
    const pola: Record<string, string> = {};
    let klucz = '';
    let od = 0;
    for (const m of item.matchAll(klucze)) {
      if (klucz) pola[klucz] = item.slice(od, m.index).trim();
      klucz = m[1];
      od = m.index! + m[0].length;
    }
    if (klucz) pola[klucz] = item.slice(od).trim();
    const czysc = (v = '') => v.replace(/^Kategoria:\s*/, '').replace(/[.;\s]+$/, '').trim();
    const miejsce = czysc(pola['Miejscowość']);
    const typ = czysc(pola['Typ']);
    if (/drivable/i.test(miejsce)) {
      out.drivable = /^(tak|yes)$/i.test(typ) ? 'Tak' : /^(nie|no)$/i.test(typ) ? 'Nie' : typ;
      continue;
    }
    if (/^kluczyk/i.test(miejsce)) {
      out.keys = typ;
      continue;
    }
    if (!miejsce && !typ) continue;
    out.damages.push({ miejsce: miejsce || 'Inne', typ, ocena: czysc(pola['Zaawansowanie']) });
  }
  return out;
}

export async function getCar(id: number): Promise<CarDetail | null> {
  const rows = await query<Row & { info: any }>(
    `select v.*, c.info from web.cars v join public.cars c on c.enroll_id = v.id where v.id = $1`,
    [id],
  );
  if (!rows.length) return null;
  const r = rows[0];
  const car = toCar(r);
  const info = r.info || {};
  const specs = (info.specs || {}) as Record<string, Record<string, string>>;

  const sekcje: CarDetail['specs'] = [];
  for (const [klucz, tytul] of Object.entries(SEKCJE)) {
    const pola = Object.entries(specs[klucz] || {})
      .filter(([k, v]) => !UKRYTE_POLA.test(k) && typeof v === 'string' && v.trim())
      .map(([k, v]) => ({ nazwa: NAZWY_POL[k] || k, wartosc: String(v).trim() }));
    if (pola.length) sekcje.push({ sekcja: tytul, pola });
  }
  const wyp = specs['Wyposażenie']?.['Wyposażenie'] || '';
  const equipment = [
    ...new Set(
      wyp
        .split(';')
        .map((s) => s.trim().replace(/\.+$/, ''))
        .filter((s) => s.length > 1),
    ),
  ];
  const stan = parseDamages(specs['Stan']?.['Uszkodzenia']);
  const serwis = specs['Konserwacja i utrzymanie w należytym stanie'] || {};
  const photos = Array.isArray(info.photos) ? info.photos.filter((p: unknown) => typeof p === 'string' && PHOTO_RE.test(p)) : [];

  return {
    ...car,
    specs: sekcje,
    equipment,
    damages: stan.damages,
    drivable: stan.drivable,
    keys: stan.keys || (info.keys != null ? String(info.keys) : ''),
    serviceBook: typeof info.service_book === 'boolean' ? info.service_book : null,
    lastService: serwis['Ostatni serwis'] || '',
    body: specs['Zewnątrz']?.['Typ nadwozia'] || '',
    seats: specs['Wewnątrz']?.['Liczba miejsc'] || '',
    drive: specs['Silnik']?.['Napęd'] || '',
    doors: typeof info.doors === 'number' ? info.doors : null,
    description: typeof info.details === 'string' ? info.details : '',
    photos,
  };
}

// ------------------------------------------------------------------ zestawienia

export interface Facets {
  marki: { nazwa: string; ile: number }[];
  modele: { nazwa: string; ile: number }[];
  paliwa: string[];
  kraje: { nazwa: string; ile: number }[];
  lata: { min: number | null; max: number | null };
}

export async function facets(marka?: string): Promise<Facets> {
  const [marki, modele, paliwa, kraje, lata] = await Promise.all([
    query<{ nazwa: string; ile: string }>(
      `select brand as nazwa, count(*) as ile from web.cars where live and brand is not null group by brand order by brand`,
    ),
    marka
      ? query<{ nazwa: string; ile: string }>(
          `select min(model) as nazwa, count(*) as ile from web.cars where live and lower(brand) = lower(web.brand($1))
           and model is not null group by lower(model) order by 1`,
          [marka],
        )
      : Promise.resolve([]),
    query<{ fuel: string }>(`select distinct fuel from web.cars where live and fuel is not null`),
    query<{ nazwa: string; ile: string }>(
      `select country as nazwa, count(*) as ile from web.cars where live and country is not null group by country order by 2 desc`,
    ),
    query<{ min: number | null; max: number | null }>(`select min(year) as min, max(year) as max from web.cars where live`),
  ]);
  return {
    marki: marki.map((m) => ({ nazwa: m.nazwa, ile: Number(m.ile) })),
    modele: modele.map((m) => ({ nazwa: m.nazwa, ile: Number(m.ile) })),
    paliwa: [...new Set(paliwa.map((p) => paliwo(p.fuel)))].sort(),
    kraje: kraje.map((k) => ({ nazwa: k.nazwa, ile: Number(k.ile) })),
    lata: lata[0] ?? { min: null, max: null },
  };
}

export interface Stats {
  live: number;
  kraje: number;
  aukcje: number;
  dzis: number;
  najblizszy: Date | null;
  marki: string[];
}

export async function stats(): Promise<Stats> {
  const [r] = await query<{ live: string; kraje: string; aukcje: string; dzis: string; najblizszy: Date | null }>(
    `select count(*) as live, count(distinct country) as kraje, count(distinct auction_id) as aukcje,
            count(*) filter (where ends_at < now() + interval '24 hours') as dzis, min(ends_at) as najblizszy
     from web.cars where live`,
  );
  const marki = await query<{ brand: string }>(
    `select brand from web.cars where brand is not null and (live or ends_at > now() - interval '30 days')
     group by brand order by count(*) desc limit 18`,
  );
  return {
    live: Number(r.live),
    kraje: Number(r.kraje),
    aukcje: Number(r.aukcje),
    dzis: Number(r.dzis),
    najblizszy: r.najblizszy,
    marki: marki.map((m) => ladnie(m.brand)),
  };
}

/** Marki i modele do formularza powiadomień: wszystko, co kiedykolwiek było w bazie, plus popularne. */
const POPULARNE = [
  'Audi', 'BMW', 'Citroën', 'Cupra', 'Dacia', 'Fiat', 'Ford', 'Honda', 'Hyundai', 'Iveco', 'Jaguar', 'Jeep', 'Kia',
  'Land Rover', 'Lexus', 'Mazda', 'Mercedes-Benz', 'MG', 'Mini', 'Mitsubishi', 'Nissan', 'Opel', 'Peugeot',
  'Polestar', 'Porsche', 'Renault', 'Seat', 'Škoda', 'Tesla', 'Toyota', 'Volkswagen', 'Volvo',
];

export async function allMakes(): Promise<string[]> {
  const rows = await query<{ brand: string }>(`select distinct brand from web.cars where brand is not null`);
  const seen = new Map<string, string>();
  for (const m of [...POPULARNE, ...rows.map((r) => ladnie(r.brand))]) {
    if (!seen.has(m.toLowerCase())) seen.set(m.toLowerCase(), m);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'pl'));
}

export async function modelsOf(marka: string): Promise<{ nazwa: string; ile: number }[]> {
  const rows = await query<{ nazwa: string; ile: string }>(
    `select min(model) as nazwa, count(*) filter (where live) as ile from web.cars
     where lower(brand) = lower(web.brand($1)) and model is not null group by lower(model) order by 1`,
    [marka],
  );
  return rows.map((r) => ({ nazwa: ladnie(r.nazwa), ile: Number(r.ile) }));
}

/** Kryteria powiadomienia – te same warunki stosuje worker (umowa/oferty_ze_strony.py). */
export interface Criteria {
  marka: string;
  model?: string | null;
  rocznikOd?: number | null;
  rocznikDo?: number | null;
  cenaDo?: number | null;
}

export function criteriaWhere(c: Criteria): { sql: string; params: unknown[] } {
  const params: unknown[] = [c.marka];
  const w = ['live', 'lower(brand) = lower(web.brand($1))'];
  if (c.model) {
    params.push(c.model.toLowerCase());
    w.push(`(lower(model) = $${params.length} or lower(model) like $${params.length} || ' %')`);
  }
  if (c.rocznikOd) {
    params.push(c.rocznikOd);
    w.push(`year >= $${params.length}`);
  }
  if (c.rocznikDo) {
    params.push(c.rocznikDo);
    w.push(`year <= $${params.length}`);
  }
  if (c.cenaDo) {
    params.push(c.cenaDo);
    w.push(`price_pln <= $${params.length}`);
  }
  return { sql: w.join(' and '), params };
}

export async function matching(c: Criteria, limit = 3): Promise<{ total: number; cars: Car[] }> {
  const { sql, params } = criteriaWhere(c);
  const rows = await query<Row>(
    `select *, count(*) over () as total from web.cars where ${sql} order by ends_at limit ${Math.min(limit, 12)}`,
    params,
  );
  return { total: rows.length ? Number(rows[0].total) : 0, cars: rows.map(toCar) };
}

export async function liveIds(): Promise<{ id: number; href: string; updated: Date }[]> {
  const rows = await query<Row & { updated_at: Date }>(`select * from web.cars where live order by ends_at`);
  return rows.map((r) => {
    const c = toCar(r);
    return { id: c.id, href: c.href, updated: r.updated_at };
  });
}

export async function photoFolder(id: number): Promise<{ folder: string; photos: string[] } | null> {
  const rows = await query<{ folder: string | null; photos: unknown }>(
    `select folder, info->'photos' as photos from public.cars where enroll_id = $1`,
    [id],
  );
  if (!rows.length || !rows[0].folder) return null;
  const photos = Array.isArray(rows[0].photos) ? (rows[0].photos as unknown[]).filter((p): p is string => typeof p === 'string') : [];
  return { folder: rows[0].folder, photos };
}
