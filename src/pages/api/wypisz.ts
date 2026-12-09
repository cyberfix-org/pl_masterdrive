import type { APIRoute } from 'astro';
import { unsubscribe } from '../../lib/subscriptions';

/** Jednoklikowe wypisanie z nagłówka List-Unsubscribe-Post (RFC 8058) – Gmail, Outlook, Apple Mail. */
export const POST: APIRoute = async ({ url }) => {
  const token = url.searchParams.get('t') || '';
  await unsubscribe(token, false).catch((e) => console.error('[wypisz]', (e as Error).message));
  return new Response('Wypisano.', { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } });
};

/** Starsze programy pocztowe otwierają adres z List-Unsubscribe GET-em – pokazujemy stronę z przyciskiem. */
export const GET: APIRoute = ({ url }) =>
  new Response(null, { status: 303, headers: { location: `/newsletter/wypisz?t=${encodeURIComponent(url.searchParams.get('t') || '')}` } });
