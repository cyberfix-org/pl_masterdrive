import { solveChallenge, type Challenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { describe, expect, it } from 'vitest';
import { nowaZagadka, sekretCaptcha, sprawdzCaptcha, WAZNOSC_S } from '../src/lib/captcha';

const SEKRET = 'test-sekret-captcha-0123456789abcdef';
const T0 = Date.parse('2027-01-01T12:00:00Z');

/** Rozwiązanie tak, jak wysyła je widżet: base64 z { challenge: { parameters, signature }, solution }. */
async function rozwiaz(ch: Challenge): Promise<string> {
  const solution = await solveChallenge({ challenge: ch, deriveKey });
  if (!solution) throw new Error('brak rozwiązania');
  return Buffer.from(JSON.stringify({ challenge: { parameters: ch.parameters, signature: ch.signature }, solution })).toString('base64');
}

describe('CAPTCHA (ALTCHA)', () => {
  it('sekret: co najmniej 32 znaki', () => {
    expect(sekretCaptcha({})).toBeNull();
    expect(sekretCaptcha({ ALTCHA_SECRET: 'krotki' })).toBeNull();
    expect(sekretCaptcha({ ALTCHA_SECRET: ` ${SEKRET} ` })).toBe(SEKRET);
  });

  it('rozwiązana zagadka przechodzi, a wynik ma identyfikator do blokady ponownego użycia', async () => {
    const ch = await nowaZagadka(SEKRET, T0);
    const w = await sprawdzCaptcha(await rozwiaz(ch), SEKRET, T0 + 60_000);
    expect(w).toEqual({ ok: true, id: ch.parameters.nonce });
  });

  it('odrzuca brak, śmieci, inny sekret i podmienione parametry', async () => {
    expect(await sprawdzCaptcha(undefined, SEKRET)).toEqual({ ok: false, powod: 'brak captcha' });
    expect(await sprawdzCaptcha('  ', SEKRET)).toEqual({ ok: false, powod: 'brak captcha' });
    expect(await sprawdzCaptcha('to-nie-base64-json', SEKRET)).toEqual({ ok: false, powod: 'zła captcha' });
    // „test” z widżetu w trybie testowym
    const testowa = Buffer.from(JSON.stringify({ challenge: null, solution: null, test: true })).toString('base64');
    expect(await sprawdzCaptcha(testowa, SEKRET)).toEqual({ ok: false, powod: 'zła captcha' });

    const ch = await nowaZagadka(SEKRET, T0);
    const dobra = await rozwiaz(ch);
    expect((await sprawdzCaptcha(dobra, 'inny-sekret-captcha-0123456789abcdef', T0)).ok).toBe(false);

    // odmłodzenie zagadki zmienia podpisane parametry
    const p = JSON.parse(Buffer.from(dobra, 'base64').toString());
    p.challenge.parameters.data.t = Math.floor(T0 / 1000) + 3600;
    expect(await sprawdzCaptcha(Buffer.from(JSON.stringify(p)).toString('base64'), SEKRET, T0)).toEqual({ ok: false, powod: 'zła captcha' });
  });

  it('wiek liczony od wydania do przyjęcia zgłoszenia przez Netlify', async () => {
    const ch = await nowaZagadka(SEKRET, T0);
    const r = await rozwiaz(ch);
    expect((await sprawdzCaptcha(r, SEKRET, T0 + (WAZNOSC_S - 60) * 1000)).ok).toBe(true);
    expect(await sprawdzCaptcha(r, SEKRET, T0 + (WAZNOSC_S + 60) * 1000)).toEqual({ ok: false, powod: 'captcha przeterminowana' });
    // zagadka „z przyszłości” (ponad 5 min) – odrzucona
    expect(await sprawdzCaptcha(r, SEKRET, T0 - 10 * 60_000)).toEqual({ ok: false, powod: 'captcha przeterminowana' });
  });
});
