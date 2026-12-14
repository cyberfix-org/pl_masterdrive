import { describe, expect, it } from 'vitest';
import { looksLikeBot } from '../src/lib/http';
import { FORMULARZE, pola, przetworz } from '../src/lib/zgloszenia';

const zgl = (data: Record<string, unknown>) => ({ id: 'x', created_at: '2026-12-14T10:00:05Z', data });

describe('zgłoszenia z Netlify Forms', () => {
  it('pola jako tekst, bez obiektów', () => {
    expect(pola(zgl({ lot: 27084645, email: 'a@b.pl', ip: '1.2.3.4', zgoda: 'on', puste: null, obiekt: { a: 1 } }))).toEqual({
      lot: '27084645',
      email: 'a@b.pl',
      ip: '1.2.3.4',
      zgoda: 'on',
    });
  });
  it('zapis na powiadomienia przed potwierdzeniem', () => {
    expect(FORMULARZE.indexOf('powiadomienia')).toBeLessThan(FORMULARZE.indexOf('potwierdzenie'));
  });
  it('błędne pola odrzucone bez dotykania bazy', async () => {
    expect(await przetworz('oferta', zgl({ lot: 'abc', email: 'a@b.pl' }))).toEqual({ przyjete: false, opis: 'brak numeru auta' });
    expect(await przetworz('powiadomienia', zgl({ email: 'zly', marka: 'Ford', zgoda: 'on' }))).toEqual({ przyjete: false, opis: 'zły e-mail' });
    expect(await przetworz('powiadomienia', zgl({ email: 'a@b.pl', marka: 'Ford' }))).toEqual({ przyjete: false, opis: 'brak zgody' });
    expect((await przetworz('kontakt', zgl({}))).przyjete).toBe(false);
  });
  it('pułapka na boty: ukryte pole i zbyt szybka wysyłka', async () => {
    const teraz = Date.parse('2026-12-14T10:00:05Z');
    expect(looksLikeBot({ strona_www: 'http://spam' }, teraz)).toBe(true);
    expect(looksLikeBot({ t: String(teraz - 500) }, teraz)).toBe(true);
    expect(looksLikeBot({ t: String(teraz - 60_000) }, teraz)).toBe(false);
    // zegar klienta się spieszy – to nie bot
    expect(looksLikeBot({ t: String(teraz + 30_000) }, teraz)).toBe(false);
    expect(await przetworz('oferta', zgl({ lot: '1', email: 'a@b.pl', strona_www: 'x' }))).toEqual({ przyjete: false, opis: 'bot' });
  });
});
