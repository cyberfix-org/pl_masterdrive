import type { APIRoute } from 'astro';
import { SITE_URL } from '../lib/config';

/**
 * robots.txt: wszystko dostępne dla wyszukiwarek i asystentów AI poza funkcjami (/api/) i danymi JSON
 * dla skryptów (/dane/). Strony, które nie mają trafiać do wyników (potwierdzenia z e-maili,
 * „Dziękujemy”, 404), mają <meta name="robots" content="noindex"> – NIE blokujemy ich tutaj, bo robot,
 * który nie może pobrać strony, nie zobaczy noindex i mógłby zaindeksować sam adres.
 */
export const GET: APIRoute = () =>
  new Response(
    [
      '# MasterDrive – auta z europejskich aukcji B2B',
      `# Opis strony dla asystentów AI: ${SITE_URL}/llms.txt`,
      '',
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /dane/',
      '',
      `Sitemap: ${SITE_URL}/sitemap.xml`,
      '',
    ].join('\n'),
    { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } },
  );
