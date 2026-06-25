import type { APIRoute } from 'astro';
import { searchCars, type CarFilters } from '../../lib/cars';

export const prerender = false;

/**
 * Publiczne API wyszukiwarki: GET /api/cars?q=&brand=&minPrice=...
 * Zwraca JSON z wynikami i paginacją.
 */
export const GET: APIRoute = async ({ url }) => {
  const p = url.searchParams;
  const num = (k: string) => {
    const v = p.get(k);
    if (!v) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };
  const str = (k: string) => p.get(k)?.trim() || undefined;

  const filters: CarFilters = {
    q: str('q'),
    brand: str('brand'),
    model: str('model'),
    fuel: str('fuel'),
    bodyType: str('bodyType'),
    transmission: str('transmission'),
    minPrice: num('minPrice'),
    maxPrice: num('maxPrice'),
    minYear: num('minYear'),
    maxYear: num('maxYear'),
    maxMileage: num('maxMileage'),
    featured: p.get('featured') === '1' || p.get('featured') === 'true' ? true : undefined,
    sort: (str('sort') as CarFilters['sort']) ?? 'newest',
    page: num('page') ?? 1,
    perPage: num('perPage') ?? 12,
  };

  const results = await searchCars(filters);
  return new Response(JSON.stringify(results), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
