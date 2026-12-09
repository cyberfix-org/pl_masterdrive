import type { APIRoute } from 'astro';
import { matching } from '../../lib/cars';
import { intOrNull, json } from '../../lib/http';
import { zl } from '../../lib/format';

/** Ile aut na trwających aukcjach pasuje teraz do kryteriów powiadomienia (podgląd w formularzu). */
export const GET: APIRoute = async ({ url }) => {
  const p = url.searchParams;
  const marka = p.get('marka')?.trim().slice(0, 60);
  if (!marka) return json({ total: 0, auta: [] });
  const { total, cars } = await matching({
    marka,
    model: p.get('model')?.trim().slice(0, 60) || null,
    rocznikOd: intOrNull(p.get('od') ?? undefined, 1950, 2100),
    rocznikDo: intOrNull(p.get('do') ?? undefined, 1950, 2100),
    cenaDo: intOrNull(p.get('cena') ?? undefined, 1, 100_000_000),
  });
  return json(
    {
      total,
      auta: cars.map((c) => ({ nazwa: c.name, rok: c.year, cena: zl(c.price.pln), href: c.href, foto: c.cover ? `/foto/${c.id}/${c.cover}?w=480` : null })),
    },
    200,
    { 'cache-control': 'public, max-age=60' },
  );
};
