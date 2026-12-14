import type { APIRoute } from 'astro';
import { allLive } from '../../lib/cars';
import { fotoUrl } from '../../lib/foto';

/** Trwające aukcje w skrócie – podgląd pasujących aut w formularzu powiadomień (src/scripts/forms.ts). */
export const GET: APIRoute = async () => {
  const auta = (await allLive()).map((c) => ({
    marka: c.brand,
    model: c.model,
    nazwa: c.name,
    rok: c.year,
    cena: c.price.pln,
    koniec: c.endsAt ? c.endsAt.getTime() : null,
    href: c.href,
    foto: c.cover ? fotoUrl(c.id, c.cover, 480) : null,
  }));
  return new Response(JSON.stringify(auta), { headers: { 'content-type': 'application/json; charset=utf-8' } });
};
