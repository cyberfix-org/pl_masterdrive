import { describe, expect, it } from 'vitest';
import { marka, parseFilters, pasuje, pasujeDoPowiadomienia, sortuj, type AutoListy } from '../src/lib/filtry';

const auto = (x: Partial<AutoListy>): AutoListy => ({
  id: 1,
  marka: 'Ford',
  model: 'Transit',
  paliwo: 'diesel',
  dostawcze: true,
  kraj: 'Dania',
  rok: 2020,
  cena: 80_000,
  przebieg: 120_000,
  koniec: 2_000,
  nowe: 1_000,
  tekst: 'ford ford transit trend ford transit 2.0',
  ...x,
});

describe('parseFilters', () => {
  it('odrzuca śmieci i ustawia domyślne', () => {
    const f = parseFilters(new URLSearchParams('marka=Ford&od=abc&cena=80 000&sort=;drop&strona=-3'));
    expect(f.marka).toBe('Ford');
    expect(f.rocznikOd).toBeUndefined();
    expect(f.cenaDo).toBe(80000);
    expect(f.sort).toBe('koniec');
    expect(f.strona).toBe(1);
  });
});

describe('pasuje (jak dawny SQL listy)', () => {
  const f = (q: string) => parseFilters(new URLSearchParams(q));
  it('marka bez wariantów zapisu i bez wielkości liter', () => {
    expect(pasuje(auto({ marka: 'Volkswagen' }), f('marka=VW'))).toBe(true);
    expect(pasuje(auto({}), f('marka=ford&model=transit'))).toBe(true);
    expect(pasuje(auto({}), f('marka=Ford&model=Transit Custom'))).toBe(false);
  });
  it('paliwo: hybryda diesla to i hybryda, i diesel', () => {
    const h = auto({ paliwo: 'hybryda (diesel)' });
    expect(pasuje(h, f('paliwo=Hybryda'))).toBe(true);
    expect(pasuje(h, f('paliwo=Diesel'))).toBe(true);
    expect(pasuje(h, f('paliwo=Benzyna'))).toBe(false);
    expect(pasuje(auto({ paliwo: 'petrol' }), f('paliwo=Benzyna'))).toBe(true);
  });
  it('brak wartości nie przechodzi przez limit', () => {
    expect(pasuje(auto({ cena: null }), f('cena=90000'))).toBe(false);
    expect(pasuje(auto({ rok: null }), f('od=2019'))).toBe(false);
    expect(pasuje(auto({}), f('od=2019&do=2020&cena=80000&przebieg=120000'))).toBe(true);
  });
  it('rodzaj i wyszukiwanie po słowach', () => {
    expect(pasuje(auto({}), f('rodzaj=osobowe'))).toBe(false);
    expect(pasuje(auto({}), f('q=Transit 2.0'))).toBe(true);
    expect(pasuje(auto({}), f('q=transit custom'))).toBe(false);
  });
});

describe('sortuj', () => {
  const lista = [auto({ id: 1, cena: null, koniec: 5 }), auto({ id: 2, cena: 50, koniec: 3 }), auto({ id: 3, cena: 10, koniec: 3 })];
  it('koniec, potem numer', () => expect(sortuj(lista, 'koniec').map((a) => a.id)).toEqual([2, 3, 1]));
  it('puste ceny na końcu w obu kierunkach', () => {
    expect(sortuj(lista, 'cena-rosnaco').map((a) => a.id)).toEqual([3, 2, 1]);
    expect(sortuj(lista, 'cena-malejaco').map((a) => a.id)).toEqual([2, 3, 1]);
  });
});

describe('powiadomienia', () => {
  it('model po słowie, nie po fragmencie', () => {
    const k = { marka: 'Ford', model: 'Transit' };
    expect(pasujeDoPowiadomienia(auto({ model: 'Transit Custom' }), k)).toBe(true);
    expect(pasujeDoPowiadomienia(auto({ model: 'Transitxyz' }), k)).toBe(false);
  });
  it('rocznik i budżet', () => {
    expect(pasujeDoPowiadomienia(auto({}), { marka: 'Ford', rocznikOd: 2021 })).toBe(false);
    expect(pasujeDoPowiadomienia(auto({}), { marka: 'Ford', cenaDo: 80_000 })).toBe(true);
  });
  it('marka jak web.brand()', () => {
    expect(marka('AUDI')).toBe('Audi');
    expect(marka('BMW')).toBe('BMW');
    expect(marka('skoda')).toBe('Škoda');
  });
});
