import type { APIRoute, GetStaticPaths } from 'astro';
import { photo, zdjeciaDoPublikacji, type Zdjecie } from '../../../../lib/photos';

/** /foto/27084646/1000/001.webp – pomniejszone zdjęcia aut, zapisywane przy publikacji jako zwykłe pliki. */
export const getStaticPaths = (async () =>
  (await zdjeciaDoPublikacji()).map((z) => ({ params: { id: String(z.id), w: String(z.w), file: z.plik }, props: { ...z } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const z = props as Zdjecie;
  return new Response(new Uint8Array(await photo(z.src, z.w, z.format)), {
    headers: { 'content-type': z.format === 'webp' ? 'image/webp' : 'image/jpeg' },
  });
};
