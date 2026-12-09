import type { APIRoute } from 'astro';
import { liveIds } from '../lib/cars';
import { SITE_URL } from '../lib/config';

export const GET: APIRoute = async () => {
  const cars = await liveIds().catch(() => []);
  const urls = [
    { loc: '/', priority: '1.0' },
    { loc: '/aukcje', priority: '0.9' },
    { loc: '/polityka-prywatnosci', priority: '0.2' },
    ...cars.map((c) => ({ loc: c.href, priority: '0.7', lastmod: c.updated.toISOString().slice(0, 10) })),
  ];
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map((u) => `  <url><loc>${SITE_URL}${u.loc}</loc>${'lastmod' in u && u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`)
      .join('\n') +
    '\n</urlset>\n';
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=1800' } });
};
