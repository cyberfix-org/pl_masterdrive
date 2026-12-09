import { defineMiddleware } from 'astro:middleware';
import { SITE_URL } from './lib/config';

const allowed = new Set(
  [SITE_URL, ...(process.env.ALLOWED_ORIGINS || '').split(',')]
    .map((o) => o.trim())
    .filter(Boolean)
    .map((o) => new URL(o).origin),
);

/** Formularze wysyłane z innej strony (CSRF) odrzucamy. Wyjątek: jednoklikowe wypisanie z e-maila. */
function crossSite(request: Request, url: URL): boolean {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') return false;
  if (url.pathname === '/api/wypisz') return false;
  const origin = request.headers.get('origin');
  if (!origin) return false; // przeglądarki zawsze wysyłają Origin przy POST; bez niego to nie CSRF
  return origin !== url.origin && !allowed.has(origin);
}

export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  if (crossSite(request, url)) {
    return new Response('Formularz z innej strony – odrzucony.', { status: 403 });
  }
  const response = await next();
  const h = response.headers;
  h.set('x-content-type-options', 'nosniff');
  h.set('referrer-policy', 'strict-origin-when-cross-origin');
  h.set('x-frame-options', 'DENY');
  h.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  h.set('cross-origin-opener-policy', 'same-origin');
  if (!h.has('cache-control') && (h.get('content-type') || '').includes('text/html')) {
    h.set('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
  }
  return response;
});
