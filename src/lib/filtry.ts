/**
 * Filtry listy aukcji i dopasowanie powiadomień – liczone w przeglądarce, bo strona na Netlify jest
 * statyczna (dane aut trafiają do HTML-a i /dane/auta.json przy publikacji). Bez importów z serwera:
 * ten moduł ładuje też przeglądarka.
 */

export const SORTY = {
  koniec: 'Kończące się najwcześniej',
  nowe: 'Najnowsze',
  'cena-rosnaco': 'Cena: od najniższej',
  'cena-malejaco': 'Cena: od najwyższej',
  rocznik: 'Rocznik: od najnowszych',
  przebieg: 'Przebieg: od najmniejszego',
} as const;
export type Sort = keyof typeof SORTY;

export const PALIWA = ['Benzyna', 'Diesel', 'Hybryda', 'Elektryczny'] as const;

/** Aut na stronie listy aukcji. */
export const NA_STRONE = 24;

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
  const n = Number(v.replace(/[\s ]/g, ''));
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

export const filtrowane = (f: Filters): boolean =>
  Boolean(f.marka || f.model || f.paliwo || f.kraj || f.rocznikOd || f.rocznikDo || f.cenaDo || f.przebiegDo || f.szukaj || f.rodzaj);

/** Marka bez wariantów zapisu – to samo co funkcja web.brand() w bazie (db/schema.sql). */
export function marka(make: string | null | undefined): string {
  const t = (make || '').trim();
  const znane: Record<string, string> = {
    vw: 'Volkswagen',
    volkswagen: 'Volkswagen',
    mercedes: 'Mercedes-Benz',
    'mercedes benz': 'Mercedes-Benz',
    'mercedes-benz': 'Mercedes-Benz',
    skoda: 'Škoda',
    škoda: 'Škoda',
    citroen: 'Citroën',
    citroën: 'Citroën',
  };
  if (znane[t.toLowerCase()]) return znane[t.toLowerCase()];
  return t === t.toUpperCase() && t.length > 3 ? t.charAt(0) + t.slice(1).toLowerCase() : t;
}

/** Auto na liście – to, czego potrzebują filtry i sortowanie (JSON w stronie /aukcje). */
export interface AutoListy {
  id: number;
  marka: string;
  model: string;
  /** paliwo tak, jak jest w danych aukcji (małymi literami) */
  paliwo: string;
  dostawcze: boolean;
  kraj: string;
  rok: number | null;
  cena: number | null;
  przebieg: number | null;
  /** koniec aukcji i pierwsze pojawienie się (ms od 1970) */
  koniec: number | null;
  nowe: number;
  /** marka, model, wersja i tytuł małymi literami – do wyszukiwania */
  tekst: string;
}

const PALIWO: Record<string, (p: string) => boolean> = {
  Elektryczny: (p) => p.includes('elektr'),
  Hybryda: (p) => p.includes('hybr'),
  Diesel: (p) => p.includes('diesel'),
  Benzyna: (p) => p.includes('benz') || p.startsWith('petrol'),
};

export function pasuje(a: AutoListy, f: Filters): boolean {
  if (f.marka && a.marka.toLowerCase() !== marka(f.marka).toLowerCase()) return false;
  if (f.model && a.model.toLowerCase() !== f.model.toLowerCase()) return false;
  if (f.paliwo && PALIWO[f.paliwo] && !PALIWO[f.paliwo](a.paliwo)) return false;
  if (f.kraj && a.kraj !== f.kraj) return false;
  if (f.rocznikOd && (a.rok == null || a.rok < f.rocznikOd)) return false;
  if (f.rocznikDo && (a.rok == null || a.rok > f.rocznikDo)) return false;
  if (f.cenaDo && (a.cena == null || a.cena > f.cenaDo)) return false;
  if (f.przebiegDo && (a.przebieg == null || a.przebieg > f.przebiegDo)) return false;
  if (f.rodzaj === 'osobowe' && a.dostawcze) return false;
  if (f.rodzaj === 'dostawcze' && !a.dostawcze) return false;
  if (f.szukaj) {
    for (const slowo of f.szukaj.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)) {
      if (!a.tekst.includes(slowo)) return false;
    }
  }
  return true;
}

const rosnaco = (x: number | null, y: number | null) => (x == null ? (y == null ? 0 : 1) : y == null ? -1 : x - y);
const malejaco = (x: number | null, y: number | null) => (x == null ? (y == null ? 0 : 1) : y == null ? -1 : y - x);

/** Kolejność jak w dawnym SQL-u: wartości puste na końcu, remis rozstrzyga numer auta. */
export function sortuj<T extends AutoListy>(auta: T[], sort: Sort): T[] {
  const cmp: Record<Sort, (a: T, b: T) => number> = {
    koniec: (a, b) => rosnaco(a.koniec, b.koniec) || a.id - b.id,
    nowe: (a, b) => b.nowe - a.nowe || b.id - a.id,
    'cena-rosnaco': (a, b) => rosnaco(a.cena, b.cena) || a.id - b.id,
    'cena-malejaco': (a, b) => malejaco(a.cena, b.cena) || a.id - b.id,
    rocznik: (a, b) => malejaco(a.rok, b.rok) || a.id - b.id,
    przebieg: (a, b) => rosnaco(a.przebieg, b.przebieg) || a.id - b.id,
  };
  return [...auta].sort(cmp[sort]);
}

/** Kryteria powiadomienia – te same warunki stosuje worker ofert (umowa/oferty_ze_strony.py). */
export interface Criteria {
  marka: string;
  model?: string | null;
  rocznikOd?: number | null;
  rocznikDo?: number | null;
  cenaDo?: number | null;
}

/** Model „po słowie”: „Transit” obejmuje „Transit Custom”, ale nie „Transitxyz”. */
export function pasujeDoPowiadomienia(a: Pick<AutoListy, 'marka' | 'model' | 'rok' | 'cena'>, c: Criteria): boolean {
  if (a.marka.toLowerCase() !== marka(c.marka).toLowerCase()) return false;
  if (c.model) {
    const m = c.model.toLowerCase();
    const am = a.model.toLowerCase();
    if (am !== m && !am.startsWith(m + ' ')) return false;
  }
  if (c.rocznikOd && (a.rok == null || a.rok < c.rocznikOd)) return false;
  if (c.rocznikDo && (a.rok == null || a.rok > c.rocznikDo)) return false;
  if (c.cenaDo && (a.cena == null || a.cena > c.cenaDo)) return false;
  return true;
}
