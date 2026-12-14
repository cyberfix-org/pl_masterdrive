import type { APIRoute } from 'astro';
import { allModels } from '../../lib/cars';

/** Modele każdej marki z liczbą aut na trwających aukcjach – podpowiedzi w formularzu powiadomień. */
export const GET: APIRoute = async () =>
  new Response(JSON.stringify(await allModels()), { headers: { 'content-type': 'application/json; charset=utf-8' } });
