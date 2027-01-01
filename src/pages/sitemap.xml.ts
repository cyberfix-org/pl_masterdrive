import type { APIRoute } from 'astro';
import { liveIds } from '../lib/cars';
import { SITE_URL } from '../lib/config';
import { fotoUrl } from '../lib/foto';

/**
 * Mapa strony dla wyszukiwarek: strony stałe i strony trwających aukcji, z okładką auta (rozszerzenie
 * image: – Google szybciej znajduje zdjęcia). Strony z noindex (404, potwierdzenia) tu nie trafiają.
 */
export const GET: APIRoute = async () => {
  const cars = await liveIds().catch(() => []);
  const dzis = new Date().toISOString().slice(0, 10);
  const urls: { loc: string; priority: string; lastmod?: string; image?: string }[] = [
    { loc: '/', priority: '1.0', lastmod: dzis },
    { loc: '/aukcje', priority: '0.9', lastmod: dzis },
    ...cars.map((c) => ({
      loc: c.href,
      priority: '0.7',
      lastmod: c.updated.toISOString().slice(0, 10),
      image: c.cover ? fotoUrl(c.id, c.cover, 1000) : undefined,
    })),
    { loc: '/polityka-prywatnosci', priority: '0.2' },
    { loc: '/polityka-cookies', priority: '0.2' },
  ];
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    urls
      .map(
        (u) =>
          `  <url><loc>${SITE_URL}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority>` +
          `${u.image ? `<image:image><image:loc>${SITE_URL}${u.image}</image:loc></image:image>` : ''}</url>`,
      )
      .join('\n') +
    '\n</urlset>\n';
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=1800' } });
};
