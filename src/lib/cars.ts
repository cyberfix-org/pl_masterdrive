import { query } from './db';
import type { AutoListy } from './filtry';
import { kodKraju, ladnie, paliwo, rozliczenie, skrzynia, slug, slugAuta, osobowe } from './format';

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
  /** marka i tytuł z aukcji – do wyszukiwania */
  make: string;
  title: string;
  year: number | null;
  firstRegistration: string | null;
  mileageKm: number | null;
  fuel: string;
  fuelRaw: string;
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
  firstSeen: Date;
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
    href: `/aukcje/${id}-${brand || model ? slugAuta(brand, model, r.year) : slug(name || 'auto')}`,
    brand,
    model,
    name,
    trim: ladnie(r.trim || ''),
    make: r.make || '',
    title: r.title || '',
    year: r.year,
    firstRegistration: r.first_registration,
    mileageKm: r.mileage_km,
    fuel: paliwo(r.fuel),
    fuelRaw: r.fuel || '',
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
    firstSeen: r.first_seen_at,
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

// ------------------------------------------------------------------ lista aukcji

/** Wszystkie trwające aukcje (lista /aukcje filtruje je w przeglądarce). */
export async function allLive(): Promise<Car[]> {
  return (await query<Row>(`select * from web.cars where live order by ends_at asc, id`)).map(toCar);
}

/** Dane auta do filtrów i sortowania w przeglądarce (src/lib/filtry.ts). */
export function autoListy(c: Car): AutoListy {
  return {
    id: c.id,
    marka: c.brand,
    model: c.model,
    paliwo: c.fuelRaw.toLowerCase(),
    dostawcze: !c.passenger,
    kraj: c.country,
    rok: c.year,
    cena: c.price.pln,
    przebieg: c.mileageKm,
    koniec: c.endsAt ? c.endsAt.getTime() : null,
    nowe: c.firstSeen.getTime(),
    tekst: [c.brand, c.make, c.model, c.trim, c.title].filter(Boolean).join(' ').toLowerCase(),
  };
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

/** Modele każdej marki (podpowiedzi w formularzu powiadomień): wszystkie znane z bazy, z liczbą aut na trwających aukcjach. */
export async function allModels(): Promise<Record<string, { nazwa: string; ile: number }[]>> {
  const rows = await query<{ marka: string; nazwa: string; ile: string }>(
    `select min(brand) as marka, min(model) as nazwa, count(*) filter (where live) as ile from web.cars
     where brand is not null and model is not null group by lower(brand), lower(model) order by 1, 2`,
  );
  // jedna nazwa marki niezależnie od zapisu w danych (np. „CFMoto” i „Cfmoto”)
  const nazwy = new Map<string, string>();
  const out: Record<string, { nazwa: string; ile: number }[]> = {};
  for (const r of rows) {
    const k = ladnie(r.marka).toLowerCase();
    if (!nazwy.has(k)) nazwy.set(k, ladnie(r.marka));
    (out[nazwy.get(k)!] ??= []).push({ nazwa: ladnie(r.nazwa), ile: Number(r.ile) });
  }
  for (const lista of Object.values(out)) lista.sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'));
  return out;
}

export async function liveIds(): Promise<{ id: number; href: string; updated: Date; cover: string | null }[]> {
  const rows = await query<Row & { updated_at: Date }>(`select * from web.cars where live order by ends_at`);
  return rows.map((r) => {
    const c = toCar(r);
    return { id: c.id, href: c.href, updated: r.updated_at, cover: c.cover };
  });
}

/**
 * Auta, które dostają własną stronę przy publikacji: trwające aukcje i – gdy żadna nie trwa –
 * ostatnio zakończone pokazane na stronie głównej.
 */
export async function carsToPublish(): Promise<number[]> {
  const live = await query<{ id: string }>(`select id from web.cars where live order by ends_at, id`);
  if (live.length) return live.map((r) => Number(r.id));
  return (await recentlyEnded(4)).map((c) => c.id);
}

/** Folder i zdjęcia aut (PHOTOS_DIR/<folder>/photos/<plik>) – do pomniejszonych kopii przy publikacji. */
export async function photoFolders(ids: number[]): Promise<Map<number, { folder: string; photos: string[] }>> {
  const rows = await query<{ id: string; folder: string | null; photos: unknown }>(
    `select enroll_id as id, folder, info->'photos' as photos from public.cars where enroll_id = any($1::bigint[])`,
    [ids],
  );
  const out = new Map<number, { folder: string; photos: string[] }>();
  for (const r of rows) {
    if (!r.folder) continue;
    const photos = Array.isArray(r.photos) ? (r.photos as unknown[]).filter((p): p is string => typeof p === 'string' && PHOTO_RE.test(p)) : [];
    out.set(Number(r.id), { folder: r.folder, photos });
  }
  return out;
}
