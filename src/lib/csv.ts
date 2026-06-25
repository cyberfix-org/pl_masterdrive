import Papa from 'papaparse';
import { createCar, updateCar, type CarInput } from './cars';
import { db } from './db';
import { cars } from './db/schema';
import { eq } from 'drizzle-orm';

/**
 * Mapowanie nagłówków CSV -> pola modelu.
 * Obsługujemy zarówno nazwy polskie, jak i angielskie, niezależnie od wielkości liter.
 */
const HEADER_ALIASES: Record<string, keyof CarInput> = {
  marka: 'brand',
  brand: 'brand',
  model: 'model',
  rok: 'year',
  rocznik: 'year',
  year: 'year',
  cena: 'price',
  price: 'price',
  waluta: 'currency',
  currency: 'currency',
  przebieg: 'mileage',
  mileage: 'mileage',
  paliwo: 'fuel',
  fuel: 'fuel',
  skrzynia: 'transmission',
  transmission: 'transmission',
  nadwozie: 'bodyType',
  bodytype: 'bodyType',
  body_type: 'bodyType',
  moc: 'power',
  power: 'power',
  km: 'power',
  silnik: 'engine',
  engine: 'engine',
  kolor: 'color',
  color: 'color',
  naped: 'drivetrain',
  drivetrain: 'drivetrain',
  vin: 'vin',
  opis: 'description',
  description: 'description',
  zdjecia: 'images',
  images: 'images',
  zdjęcia: 'images',
  wyposazenie: 'features',
  wyposażenie: 'features',
  features: 'features',
  wyrozniony: 'featured',
  featured: 'featured',
  sprzedany: 'sold',
  sold: 'sold',
  opublikowany: 'published',
  published: 'published',
};

function normalizeHeader(h: string): keyof CarInput | null {
  const key = h.trim().toLowerCase().replace(/\s+/g, '_');
  return HEADER_ALIASES[key] ?? HEADER_ALIASES[key.replace(/_/g, '')] ?? null;
}

function toNumber(v: unknown, fallback = 0): number {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return fallback;
  const cleaned = v.replace(/[^\d.,-]/g, '').replace(/\s/g, '').replace(',', '.');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function toBool(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  const s = String(v).trim().toLowerCase();
  return ['1', 'true', 'tak', 'yes', 'y', 't'].includes(s);
}

function toList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String);
  if (typeof v !== 'string') return [];
  return v
    .split(/[|;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
  total: number;
}

export interface ImportOptions {
  /** Aktualizuj istniejące rekordy po VIN (jeśli podany). */
  updateByVin?: boolean;
  /** Domyślnie publikuj importowane auta. */
  defaultPublished?: boolean;
}

/**
 * Parsuje zawartość CSV i zapisuje auta do bazy.
 */
export async function importCarsFromCsv(content: string, options: ImportOptions = {}): Promise<ImportResult> {
  const parsed = Papa.parse<Record<string, string>>(content, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  const result: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [], total: 0 };

  const rows = parsed.data;
  result.total = rows.length;

  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i];
    const rowNum = i + 2; // +1 nagłówek, +1 indeks 1-based
    try {
      const input: Partial<CarInput> = {};
      for (const [header, value] of Object.entries(raw)) {
        const field = normalizeHeader(header);
        if (!field || value === undefined || value === null || value === '') continue;
        switch (field) {
          case 'year':
          case 'mileage':
          case 'power':
            input[field] = Math.round(toNumber(value));
            break;
          case 'price':
            input.price = toNumber(value);
            break;
          case 'featured':
          case 'sold':
          case 'published':
            input[field] = toBool(value);
            break;
          case 'images':
          case 'features':
            input[field] = toList(value);
            break;
          default:
            (input as Record<string, unknown>)[field] = String(value).trim();
        }
      }

      if (!input.brand || !input.model || !input.year || input.price === undefined) {
        result.skipped += 1;
        result.errors.push({ row: rowNum, message: 'Brak wymaganych pól (marka, model, rok, cena).' });
        continue;
      }

      if (input.published === undefined) {
        input.published = options.defaultPublished ?? true;
      }

      // Aktualizacja po VIN, jeśli włączona i VIN istnieje w bazie.
      if (options.updateByVin && input.vin) {
        const existing = await db.select({ id: cars.id }).from(cars).where(eq(cars.vin, input.vin)).limit(1);
        if (existing.length) {
          await updateCar(existing[0].id, input);
          result.updated += 1;
          continue;
        }
      }

      await createCar(input as CarInput);
      result.created += 1;
    } catch (err) {
      result.errors.push({ row: rowNum, message: err instanceof Error ? err.message : 'Nieznany błąd' });
      result.skipped += 1;
    }
  }

  return result;
}
