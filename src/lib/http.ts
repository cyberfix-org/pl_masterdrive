import type { APIContext } from 'astro';

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

/** Adres klienta. Za Caddy (TRUST_PROXY=1) z X-Forwarded-For, inaczej z połączenia. */
export function clientIp(ctx: APIContext): string {
  if (process.env.TRUST_PROXY === '1') {
    const xff = ctx.request.headers.get('x-forwarded-for');
    if (xff) return xff.split(',')[0].trim();
  }
  try {
    return ctx.clientAddress;
  } catch {
    return 'nieznany';
  }
}

/** Prosty limit w pamięci (jedna instancja strony): `limit` zdarzeń na `okno` ms na klucz. */
const kubelki = new Map<string, number[]>();
export function rateLimited(key: string, limit: number, okno: number): boolean {
  const now = Date.now();
  const lista = (kubelki.get(key) || []).filter((t) => now - t < okno);
  if (lista.length >= limit) {
    kubelki.set(key, lista);
    return true;
  }
  lista.push(now);
  kubelki.set(key, lista);
  if (kubelki.size > 5000) {
    for (const [k, v] of kubelki) if (!v.some((t) => now - t < okno)) kubelki.delete(k);
  }
  return false;
}

/** Treść formularza: JSON (fetch ze strony) albo zwykły formularz (bez JavaScriptu). */
export async function readForm(request: Request): Promise<{ data: Record<string, string>; wantsJson: boolean }> {
  const type = request.headers.get('content-type') || '';
  const wantsJson = (request.headers.get('accept') || '').includes('application/json');
  const data: Record<string, string> = {};
  if (type.includes('application/json')) {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    for (const [k, v] of Object.entries(body)) if (v != null) data[k] = String(v);
  } else {
    const form = await request.formData().catch(() => null);
    form?.forEach((v, k) => {
      if (typeof v === 'string') data[k] = v;
    });
  }
  return { data, wantsJson: wantsJson || type.includes('application/json') };
}

const EMAIL = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i;
export function email(v: string | undefined): string | null {
  const t = (v || '').trim().toLowerCase();
  return t.length <= 200 && EMAIL.test(t) ? t : null;
}

export const clean = (v: string | undefined, max: number): string | null => {
  const t = (v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return t ? t.slice(0, max) : null;
};

export const intOrNull = (v: string | undefined, min: number, max: number): number | null => {
  if (!v || !v.trim()) return null;
  const n = Number(v.replace(/[\s ]/g, ''));
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

/** Pułapka na boty: ukryte pole „strona” musi zostać puste, a formularz nie może być wysłany szybciej niż 2 s po wyświetleniu. */
export function looksLikeBot(data: Record<string, string>): boolean {
  if (data.strona_www) return true;
  const t = Number(data.t);
  return Number.isFinite(t) && t > 0 && Date.now() - t < 2000;
}

/** Odpowiedź formularza: JSON dla fetch, przekierowanie na stronę z komunikatem bez JavaScriptu. */
export function formReply(wantsJson: boolean, status: number, body: { ok: boolean; message: string; [k: string]: unknown }, back: string): Response {
  if (wantsJson) return json(body, status);
  const url = new URL(back, 'http://x');
  url.searchParams.set(body.ok ? 'ok' : 'blad', body.message);
  return new Response(null, { status: 303, headers: { location: url.pathname + url.search + url.hash } });
}
