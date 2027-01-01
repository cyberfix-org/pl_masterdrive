/**
 * /api/captcha – nowa zagadka CAPTCHA (ALTCHA) dla widżetu w formularzach. Rozwiązanie sprawdza serwis
 * zgłoszeń na komputerze z bazą (src/lib/captcha.ts). Sekret ALTCHA_SECRET wpisuje do zmiennych Netlify
 * serwis przy publikacji.
 */
import { nowaZagadka, sekretCaptcha } from '../../src/lib/captcha';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET') return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET' } });
  const sekret = sekretCaptcha();
  if (!sekret) return new Response('CAPTCHA nie jest skonfigurowana (ALTCHA_SECRET).', { status: 503 });
  return Response.json(await nowaZagadka(sekret), {
    headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
};

export const config = { path: '/api/captcha' };
