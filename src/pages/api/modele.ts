import type { APIRoute } from 'astro';
import { modelsOf } from '../../lib/cars';
import { json } from '../../lib/http';

/** Modele marki (do formularzy): wszystkie znane z bazy, z liczbą aut na trwających aukcjach. */
export const GET: APIRoute = async ({ url }) => {
  const marka = url.searchParams.get('marka')?.trim().slice(0, 60);
  if (!marka) return json({ modele: [] });
  return json({ modele: await modelsOf(marka) }, 200, { 'cache-control': 'public, max-age=300' });
};
