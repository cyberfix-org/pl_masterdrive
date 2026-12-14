/**
 * /api/wypisz?t=… – jednoklikowe wypisanie z nagłówka List-Unsubscribe-Post (RFC 8058: Gmail, Outlook,
 * Apple Mail wysyłają POST bez otwierania strony). Strona jest statyczna, więc funkcja tylko przekazuje
 * kod do formularza „wypisanie” w Netlify Forms; powiadomienia wyłącza serwis na komputerze z bazą.
 * GET (starsze programy pocztowe otwierają link) przekierowuje na stronę z przyciskiem.
 */
export default async (req: Request): Promise<Response> => {
  const url = new URL(req.url);
  const t = (url.searchParams.get('t') || '').trim();
  if (req.method !== 'POST') {
    return Response.redirect(new URL(`/newsletter/wypisz?t=${encodeURIComponent(t)}`, url.origin), 303);
  }
  if (/^[\w-]{20,64}$/.test(t)) {
    const body = new URLSearchParams({ 'form-name': 'wypisanie', t });
    const res = await fetch(new URL('/', url.origin), {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
    }).catch(() => null);
    if (!res?.ok) return new Response('Nie udało się wypisać – spróbuj linkiem z wiadomości.', { status: 502 });
  }
  return new Response('Wypisano.', { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
};

export const config = { path: '/api/wypisz' };
