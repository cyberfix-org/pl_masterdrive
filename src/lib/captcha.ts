/**
 * CAPTCHA formularzy: ALTCHA – zagadka obliczeniowa (proof-of-work), bez ciasteczek, bez śledzenia
 * i bez zewnętrznej usługi.
 *
 *   1. Funkcja Netlify /api/captcha (netlify/functions/captcha.mts) wydaje podpisaną zagadkę.
 *   2. Przeglądarka rozwiązuje ją w tle (widżet <altcha-widget>, src/scripts/captcha.ts) i wysyła
 *      rozwiązanie w polu „altcha” razem z formularzem.
 *   3. Serwis zgłoszeń (src/lib/zgloszenia.ts) sprawdza podpis, rozwiązanie i wiek zagadki, zanim
 *      wyśle jakikolwiek e-mail; każdej zagadki można użyć tylko raz (tabela web.captcha_uzyte).
 *
 * Wspólny sekret: ALTCHA_SECRET (co najmniej 32 znaki) w .env serwisu. Serwis przy publikacji sam
 * wpisuje go do zmiennych Netlify, z których korzysta funkcja. Bez sekretu formularze działają jak
 * wcześniej (bez CAPTCHA). Moduł nie może importować bazy – używa go też funkcja Netlify.
 */
import { createHmac } from 'node:crypto';
import { createChallenge, randomInt, verifySolution, type Challenge, type Solution } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';

/** Pole formularza z rozwiązaniem (nazwa ukrytego pola widżetu). */
export const POLE = 'altcha';

/** Zagadka jest ważna tyle sekund od wydania do przyjęcia formularza przez Netlify. */
export const WAZNOSC_S = 2 * 3600;

/**
 * Trudność: przeglądarka liczy PBKDF2 (KOSZT iteracji) dla kolejnych liczników, aż trafi na wylosowany
 * z zakresu PROBY. Średnio ok. 1,6 mln iteracji – na telefonie zwykle 1–2 s w tle, dla bota wysyłającego
 * setki formularzy to już realny koszt.
 */
const KOSZT = 2000;
const PROBY = { od: 400, do: 1200 };

export function sekretCaptcha(env: Record<string, string | undefined> = process.env): string | null {
  const s = (env.ALTCHA_SECRET || '').trim();
  return s.length >= 32 ? s : null;
}

/** Dwa sekrety HMAC biblioteki wyprowadzone z jednego ALTCHA_SECRET. */
const sekrety = (sekret: string) => ({
  hmacSignatureSecret: sekret,
  hmacKeySignatureSecret: createHmac('sha256', sekret).update('masterdrive-altcha-klucz').digest('hex'),
});

/** Nowa zagadka dla przeglądarki (odpowiedź /api/captcha). */
export function nowaZagadka(sekret: string, teraz = Date.now()): Promise<Challenge> {
  return createChallenge({
    algorithm: 'PBKDF2/SHA-256',
    cost: KOSZT,
    counter: randomInt(PROBY.do, PROBY.od),
    deriveKey,
    // czas wydania jest podpisany razem z zagadką – wiek sprawdzamy sami względem chwili przyjęcia
    // zgłoszenia przez Netlify, żeby przerwa w pracy serwisu nie unieważniała uczciwych formularzy
    data: { t: Math.floor(teraz / 1000) },
    ...sekrety(sekret),
  });
}

export type WynikCaptcha = { ok: true; id: string } | { ok: false; powod: string };

/** Sprawdzenie pola „altcha” zgłoszenia (base64 z JSON-em { challenge, solution }). */
export async function sprawdzCaptcha(pole: string | undefined, sekret: string, otrzymane = Date.now()): Promise<WynikCaptcha> {
  if (!pole || !pole.trim()) return { ok: false, powod: 'brak captcha' };
  let payload: { challenge?: Challenge; solution?: Solution };
  try {
    payload = JSON.parse(Buffer.from(pole.trim(), 'base64').toString('utf8'));
  } catch {
    return { ok: false, powod: 'zła captcha' };
  }
  const challenge = payload?.challenge;
  if (!challenge?.parameters || !payload.solution || typeof challenge.parameters.nonce !== 'string') return { ok: false, powod: 'zła captcha' };
  // zagadki bez daty ważności w parametrach (expiresAt) – inaczej biblioteka liczyłaby wiek od „teraz”
  if (challenge.parameters.expiresAt) return { ok: false, powod: 'zła captcha' };
  const wynik = await verifySolution({ challenge, solution: payload.solution, deriveKey, ...sekrety(sekret) }).catch(() => null);
  if (!wynik?.verified) return { ok: false, powod: 'zła captcha' };
  const wydana = Number(challenge.parameters.data?.t);
  const przyjeta = otrzymane / 1000;
  if (!Number.isFinite(wydana) || przyjeta - wydana > WAZNOSC_S || wydana - przyjeta > 300) return { ok: false, powod: 'captcha przeterminowana' };
  return { ok: true, id: challenge.parameters.nonce };
}
