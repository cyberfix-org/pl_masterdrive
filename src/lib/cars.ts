import { db } from './db';
import { cars, type Car, type NewCar } from './db/schema';
import { and, or, eq, gte, lte, like, desc, asc, sql, inArray } from 'drizzle-orm';
import { nanoid } from 'nanoid';

export type CarView = Omit<Car, 'images' | 'features'> & {
  images: string[];
  features: string[];
};

export interface CarFilters {
  q?: string;
  brand?: string;
  model?: string;
  fuel?: string;
  bodyType?: string;
  transmission?: string;
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  maxMileage?: number;
  featured?: boolean;
  sold?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'year_desc' | 'mileage_asc';
  page?: number;
  perPage?: number;
  includeUnpublished?: boolean;
}

/** Zamienia surowy rekord z bazy na widok z rozpakowanymi tablicami JSON. */
export function toView(car: Car): CarView {
  return {
    ...car,
    images: safeJsonArray(car.images),
    features: safeJsonArray(car.features),
  };
}

function safeJsonArray(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // usuń znaki diakrytyczne (ł, ó, ą...)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

/** Generuje unikalny slug na bazie marki/modelu/rocznika. */
export async function uniqueSlug(base: string, ignoreId?: string): Promise<string> {
  const root = slugify(base) || 'auto';
  let candidate = root;
  let n = 1;
  // pętla aż znajdziemy wolny slug
  // (mała liczba aut => brak problemu wydajnościowego)
  while (true) {
    const existing = await db.select({ id: cars.id, slug: cars.slug }).from(cars).where(eq(cars.slug, candidate)).limit(1);
    if (existing.length === 0 || (ignoreId && existing[0].id === ignoreId)) {
      return candidate;
    }
    n += 1;
    candidate = `${root}-${n}`;
  }
}

export async function searchCars(filters: CarFilters = {}): Promise<{ items: CarView[]; total: number; page: number; perPage: number; pages: number }> {
  const conditions = [];

  if (!filters.includeUnpublished) {
    conditions.push(eq(cars.published, true));
  }
  if (filters.q) {
    const term = `%${filters.q}%`;
    conditions.push(
      or(
        like(cars.brand, term),
        like(cars.model, term),
        like(cars.description, term),
        like(cars.color, term)
      )
    );
  }
  if (filters.brand) conditions.push(eq(cars.brand, filters.brand));
  if (filters.model) conditions.push(eq(cars.model, filters.model));
  if (filters.fuel) conditions.push(eq(cars.fuel, filters.fuel));
  if (filters.bodyType) conditions.push(eq(cars.bodyType, filters.bodyType));
  if (filters.transmission) conditions.push(eq(cars.transmission, filters.transmission));
  if (typeof filters.minPrice === 'number') conditions.push(gte(cars.price, filters.minPrice));
  if (typeof filters.maxPrice === 'number') conditions.push(lte(cars.price, filters.maxPrice));
  if (typeof filters.minYear === 'number') conditions.push(gte(cars.year, filters.minYear));
  if (typeof filters.maxYear === 'number') conditions.push(lte(cars.year, filters.maxYear));
  if (typeof filters.maxMileage === 'number') conditions.push(lte(cars.mileage, filters.maxMileage));
  if (filters.featured) conditions.push(eq(cars.featured, true));
  if (typeof filters.sold === 'boolean') conditions.push(eq(cars.sold, filters.sold));

  const where = conditions.length ? and(...conditions) : undefined;

  const orderBy = (() => {
    switch (filters.sort) {
      case 'price_asc':
        return asc(cars.price);
      case 'price_desc':
        return desc(cars.price);
      case 'year_desc':
        return desc(cars.year);
      case 'mileage_asc':
        return asc(cars.mileage);
      case 'newest':
      default:
        return desc(cars.createdAt);
    }
  })();

  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(60, Math.max(1, filters.perPage ?? 12));
  const offset = (page - 1) * perPage;

  const totalRow = await db.select({ count: sql<number>`count(*)` }).from(cars).where(where);
  const total = Number(totalRow[0]?.count ?? 0);

  const rows = await db.select().from(cars).where(where).orderBy(orderBy).limit(perPage).offset(offset);

  return {
    items: rows.map(toView),
    total,
    page,
    perPage,
    pages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export async function getCarBySlug(slug: string): Promise<CarView | null> {
  const rows = await db.select().from(cars).where(eq(cars.slug, slug)).limit(1);
  return rows.length ? toView(rows[0]) : null;
}

export async function getCarByVin(vin: string): Promise<CarView | null> {
  const rows = await db.select().from(cars).where(eq(cars.vin, vin)).limit(1);
  return rows[0] ? toView(rows[0]) : null;
}

export async function getCarById(id: string): Promise<CarView | null> {
  const rows = await db.select().from(cars).where(eq(cars.id, id)).limit(1);
  return rows.length ? toView(rows[0]) : null;
}

export async function getFeaturedCars(limit = 6): Promise<CarView[]> {
  const rows = await db
    .select()
    .from(cars)
    .where(and(eq(cars.published, true), eq(cars.featured, true)))
    .orderBy(desc(cars.createdAt))
    .limit(limit);
  if (rows.length) return rows.map(toView);
  // fallback: najnowsze opublikowane
  const fallback = await db
    .select()
    .from(cars)
    .where(eq(cars.published, true))
    .orderBy(desc(cars.createdAt))
    .limit(limit);
  return fallback.map(toView);
}

/** Zwraca listy unikalnych wartości do filtrów wyszukiwarki. */
export async function getFacets() {
  const rows = await db
    .select({ brand: cars.brand, model: cars.model, fuel: cars.fuel, bodyType: cars.bodyType, year: cars.year, price: cars.price })
    .from(cars)
    .where(eq(cars.published, true));

  const brands = new Map<string, Set<string>>();
  const fuels = new Set<string>();
  const bodyTypes = new Set<string>();
  let minYear = Infinity;
  let maxYear = -Infinity;
  let minPrice = Infinity;
  let maxPrice = -Infinity;

  for (const r of rows) {
    if (!brands.has(r.brand)) brands.set(r.brand, new Set());
    brands.get(r.brand)!.add(r.model);
    if (r.fuel) fuels.add(r.fuel);
    if (r.bodyType) bodyTypes.add(r.bodyType);
    minYear = Math.min(minYear, r.year);
    maxYear = Math.max(maxYear, r.year);
    minPrice = Math.min(minPrice, r.price);
    maxPrice = Math.max(maxPrice, r.price);
  }

  return {
    brands: Object.fromEntries([...brands.entries()].map(([b, m]) => [b, [...m].sort()])),
    fuels: [...fuels].sort(),
    bodyTypes: [...bodyTypes].sort(),
    yearRange: Number.isFinite(minYear) ? [minYear, maxYear] : [2000, new Date().getFullYear()],
    priceRange: Number.isFinite(minPrice) ? [minPrice, maxPrice] : [0, 1000000],
  };
}

export interface CarInput {
  brand: string;
  model: string;
  year: number;
  price: number;
  currency?: string;
  mileage?: number;
  fuel?: string;
  transmission?: string;
  bodyType?: string;
  power?: number;
  engine?: string | null;
  color?: string | null;
  drivetrain?: string | null;
  vin?: string | null;
  description?: string | null;
  images?: string[];
  features?: string[];
  featured?: boolean;
  sold?: boolean;
  published?: boolean;
}

export async function createCar(input: CarInput): Promise<CarView> {
  const id = nanoid();
  const slug = await uniqueSlug(`${input.brand}-${input.model}-${input.year}`);
  const now = new Date();
  const record: NewCar = {
    id,
    slug,
    brand: input.brand,
    model: input.model,
    year: input.year,
    price: input.price,
    currency: input.currency ?? 'PLN',
    mileage: input.mileage ?? 0,
    fuel: input.fuel ?? 'benzyna',
    transmission: input.transmission ?? 'automatyczna',
    bodyType: input.bodyType ?? 'coupe',
    power: input.power ?? 0,
    engine: input.engine ?? null,
    color: input.color ?? null,
    drivetrain: input.drivetrain ?? null,
    vin: input.vin ?? null,
    description: input.description ?? null,
    images: JSON.stringify(input.images ?? []),
    features: JSON.stringify(input.features ?? []),
    featured: input.featured ?? false,
    sold: input.sold ?? false,
    published: input.published ?? true,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(cars).values(record);
  return toView({ ...(record as Car) });
}

export async function updateCar(id: string, input: Partial<CarInput>): Promise<void> {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  const assign = <K extends keyof CarInput>(key: K, column: string) => {
    if (input[key] !== undefined) patch[column] = input[key];
  };
  assign('brand', 'brand');
  assign('model', 'model');
  assign('year', 'year');
  assign('price', 'price');
  assign('currency', 'currency');
  assign('mileage', 'mileage');
  assign('fuel', 'fuel');
  assign('transmission', 'transmission');
  assign('bodyType', 'bodyType');
  assign('power', 'power');
  assign('engine', 'engine');
  assign('color', 'color');
  assign('drivetrain', 'drivetrain');
  assign('vin', 'vin');
  assign('description', 'description');
  assign('featured', 'featured');
  assign('sold', 'sold');
  assign('published', 'published');
  if (input.images !== undefined) patch.images = JSON.stringify(input.images);
  if (input.features !== undefined) patch.features = JSON.stringify(input.features);

  await db.update(cars).set(patch).where(eq(cars.id, id));
}

export async function deleteCar(id: string): Promise<void> {
  await db.delete(cars).where(eq(cars.id, id));
}

export async function deleteCars(ids: string[]): Promise<void> {
  if (!ids.length) return;
  await db.delete(cars).where(inArray(cars.id, ids));
}

export async function countCars(): Promise<{ total: number; published: number; sold: number }> {
  const total = await db.select({ c: sql<number>`count(*)` }).from(cars);
  const published = await db.select({ c: sql<number>`count(*)` }).from(cars).where(eq(cars.published, true));
  const sold = await db.select({ c: sql<number>`count(*)` }).from(cars).where(eq(cars.sold, true));
  return {
    total: Number(total[0]?.c ?? 0),
    published: Number(published[0]?.c ?? 0),
    sold: Number(sold[0]?.c ?? 0),
  };
}
