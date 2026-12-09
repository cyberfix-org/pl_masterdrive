import type { APIRoute } from 'astro';
import { photo, SZEROKOSCI } from '../../../lib/photos';

/** /foto/27084646/001.jpg?w=800 – zdjęcie auta pomniejszone do najbliższej dozwolonej szerokości (WebP; f=jpg dla podglądów linków). */
export const GET: APIRoute = async ({ params, url }) => {
  const id = Number(params.id);
  if (!Number.isSafeInteger(id) || id <= 0 || !params.file) return new Response('Nie ma takiego zdjęcia', { status: 404 });
  const chciane = Number(url.searchParams.get('w')) || 800;
  const width = SZEROKOSCI.find((w) => w >= chciane) ?? SZEROKOSCI[SZEROKOSCI.length - 1];
  const format = url.searchParams.get('f') === 'jpg' ? 'jpeg' : 'webp';
  try {
    const out = await photo(id, params.file, width, format);
    if (!out) return new Response('Nie ma takiego zdjęcia', { status: 404, headers: { 'cache-control': 'public, max-age=300' } });
    return new Response(new Uint8Array(out.body), {
      headers: {
        'content-type': out.type,
        'cache-control': out.placeholder ? 'public, max-age=600' : 'public, max-age=604800, stale-while-revalidate=86400',
        'x-content-type-options': 'nosniff',
      },
    });
  } catch (e) {
    console.error('[foto]', id, params.file, (e as Error).message);
    return new Response('Błąd zdjęcia', { status: 500 });
  }
};
