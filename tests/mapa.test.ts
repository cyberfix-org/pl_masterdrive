import { geoAzimuthalEqualArea } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { zaIle } from '../src/lib/format';
import { MAKS_TRAS, punktRegionu, zbudujTrasy, type WierszMapy } from '../src/lib/mapa';
import data from '../src/scripts/hero/europa.json';
import { krajW, mapa, parseMapaAukcji, projekcja, pyl, WARSZAWA, wPierscieniach } from '../src/scripts/hero/geo';

const MIASTA: [string, number, number, string][] = [
  ['Warszawa', 21.0122, 52.2297, 'PL'],
  ['Kopenhaga', 12.5683, 55.6761, 'DK'],
  ['Aarhus', 10.2039, 56.1629, 'DK'],
  ['Wiedeń', 16.3738, 48.2082, 'AT'],
  ['Berlin', 13.405, 52.52, 'DE'],
  ['Paryż', 2.3522, 48.8566, 'FR'],
  ['Madryt', -3.7038, 40.4168, 'ES'],
  ['Sztokholm', 18.0686, 59.3293, 'SE'],
];

describe('projekcja', () => {
  it('zgadza się z d3 (LAEA, środek 10°E 52°N)', () => {
    const d3 = geoAzimuthalEqualArea().rotate([-data.srodek[0], -data.srodek[1]]).scale(data.k).translate([0, 0]);
    for (const [, lon, lat] of MIASTA) {
      const [x, z] = projekcja(lon, lat);
      const [dx, dz] = d3([lon, lat])!;
      expect(x).toBeCloseTo(dx, 9);
      expect(z).toBeCloseTo(dz, 9);
    }
  });
  it('północ jest dalej (mniejsze z), wschód w prawo', () => {
    const [, zSztokholm] = projekcja(18.07, 59.33);
    const [xWarszawa, zWarszawa] = WARSZAWA;
    expect(zSztokholm).toBeLessThan(zWarszawa);
    expect(xWarszawa).toBeGreaterThan(projekcja(2.35, 48.86)[0]);
  });
});

describe('kraj pod punktem', () => {
  const m = mapa();
  it.each(MIASTA)('%s', (_n, lon, lat, kod) => {
    const [x, z] = projekcja(lon, lat);
    expect(m.kraje[krajW(x, z, m)]?.k).toBe(kod);
  });
  it('morze to żaden kraj', () => {
    expect(krajW(...projekcja(18, 56.2), m)).toBe(-1); // Bałtyk
    expect(krajW(...projekcja(3, 55), m)).toBe(-1); // Morze Północne
  });
  it('lądy spoza Europy są, ale nie reagują na kursor', () => {
    const inne = m.kraje.find((c) => !c.europa);
    expect(inne?.rings.length).toBeGreaterThan(0);
    expect(krajW(...projekcja(3, 34.5), m)).toBe(-1); // Algieria
  });
});

describe('pył', () => {
  it('wszystkie punkty leżą na lądzie swojego kraju, Polska jest gęstsza', () => {
    const m = mapa();
    const p = pyl(3000, 3, m);
    expect(p.count).toBe(3000);
    for (let i = 0; i < p.count; i += 7) {
      expect(wPierscieniach(p.xz[i * 2], p.xz[i * 2 + 1], m.kraje[p.kraj[i]].rings)).toBe(true);
    }
    // gęstość (punkty na jednostkę powierzchni ramki) Polski większa niż Niemiec
    const pl = m.kraje.findIndex((c) => c.k === 'PL');
    const de = m.kraje.findIndex((c) => c.k === 'DE');
    const area = (bbox: number[]) => (bbox[2] - bbox[0]) * (bbox[3] - bbox[1]);
    const count = (i: number) => p.kraj.filter((k) => k === i).length;
    expect(count(pl) / area(m.kraje[pl].bbox)).toBeGreaterThan(count(de) / area(m.kraje[de].bbox));
  });
  it('jest deterministyczny', () => {
    expect(pyl(50, 9).xz).toEqual(pyl(50, 9).xz);
  });
});

describe('trasy aukcji', () => {
  const koniec = new Date('2026-12-10T12:00:00Z');
  const wiersz = (w: Partial<WierszMapy>): WierszMapy => ({ country: 'Dania', location: null, live: 0, koniec: null, wszystkie: 0, ...w });

  it('regiony z lokalizacji Autoroli, różne zapisy nazw', () => {
    expect(punktRegionu('DK', 'Midt- & Sydsjælland')?.r).toBe('Midt- & Sydsjælland');
    expect(punktRegionu('AT', 'oberösterreich')?.ll).toEqual([14.05, 48.15]);
    expect(punktRegionu('DE', 'Nordrhein-Westfalen')?.ll).toEqual([7.5, 51.45]);
    // nieznany region → stolica, bez nazwy regionu
    expect(punktRegionu('NL', 'Noord-Brabant')).toEqual({ ll: [4.9, 52.37], r: null });
    expect(punktRegionu('XX', 'Gdzieś')).toBeNull();
  });

  it('trwające aukcje: tylko live, łączenie punktów, sortowanie, najbliższy koniec', () => {
    const m = zbudujTrasy([
      wiersz({ location: 'DK, Østjylland', live: 31, wszystkie: 40, koniec }),
      wiersz({ country: 'Austria', location: 'AT, Steiermark', live: 7, wszystkie: 7, koniec: new Date('2026-12-11T10:00:00Z') }),
      wiersz({ country: 'Holandia', location: 'NL, Utrecht', live: 2, wszystkie: 2, koniec }),
      wiersz({ country: 'Holandia', location: 'NL, Gelderland', live: 3, wszystkie: 3, koniec: new Date('2026-12-10T08:00:00Z') }),
      wiersz({ location: 'DK, Fyn', live: 0, wszystkie: 5 }),
    ]);
    expect(m.tryb).toBe('teraz');
    expect(m.trasy.map((t) => [t.k, t.r, t.a])).toEqual([
      ['DK', 'Østjylland', 31],
      ['AT', 'Steiermark', 7],
      ['NL', null, 5], // dwa nieznane regiony → jeden punkt w stolicy
    ]);
    expect(m.trasy[2].e).toBe('2026-12-10T08:00:00.000Z');
  });

  it('bez trwających aukcji: ostatnie 30 dni, bez czasu końca', () => {
    const m = zbudujTrasy([wiersz({ location: 'DK, Fyn', wszystkie: 5 }), wiersz({ country: 'Austria', location: null, wszystkie: 2 })]);
    expect(m.tryb).toBe('ostatnio');
    expect(m.trasy).toEqual([
      { k: 'DK', r: 'Fyn', ll: [10.4, 55.33], a: 5, e: null },
      { k: 'AT', r: null, ll: [16.37, 48.21], a: 2, e: null }, // kraj z nazwy, punkt w stolicy
    ]);
  });

  it('pusto i limit tras', () => {
    expect(zbudujTrasy([])).toEqual({ tryb: 'brak', trasy: [] });
    const duzo = Array.from({ length: 30 }, (_, i) => wiersz({ location: `DE, ${['Bayern', 'Hessen', 'Berlin', 'Hamburg', 'Bremen', 'Saarland', 'Sachsen', 'Thüringen', 'Brandenburg', 'Niedersachsen', 'Schleswig-Holstein', 'Rheinland-Pfalz', 'Baden-Württemberg', 'Nordrhein-Westfalen', 'Sachsen-Anhalt', 'Mecklenburg-Vorpommern'][i % 16]}`, live: 30 - i, koniec }));
    expect(zbudujTrasy(duzo).trasy.length).toBeLessThanOrEqual(MAKS_TRAS);
  });

  it('dane z atrybutu strony – odporne na śmieci', () => {
    expect(parseMapaAukcji(undefined)).toEqual({ tryb: 'brak', trasy: [] });
    expect(parseMapaAukcji('{"x":1}')).toEqual({ tryb: 'brak', trasy: [] });
    expect(parseMapaAukcji('{"tryb":"teraz","trasy":[]}').tryb).toBe('teraz');
  });
});

describe('zaIle', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  it.each([
    [0, 'zakończona'],
    [25, 'za 25 min'],
    [5 * 60, 'za 5 h'],
    [26 * 60, 'za 1 dzień'],
    [3 * 24 * 60, 'za 3 dni'],
  ])('%i min → %s', (min, txt) => {
    expect(zaIle(new Date(now.getTime() + min * 60000), now)).toBe(txt);
  });
});
