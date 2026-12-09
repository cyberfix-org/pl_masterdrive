import type { APIRoute } from 'astro';
import { query } from '../../lib/db';
import { json } from '../../lib/http';

/** Sprawdzenie dla Dockera i wdrożenia: strona działa i widzi bazę. */
export const GET: APIRoute = async () => {
  try {
    const [r] = await query<{ live: string }>('select count(*) filter (where live) as live from web.cars');
    return json({ ok: true, aukcje: Number(r.live) });
  } catch (e) {
    console.error('[zdrowie]', (e as Error).message);
    return json({ ok: false, blad: 'brak połączenia z bazą' }, 503);
  }
};
