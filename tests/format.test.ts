import { describe, expect, it } from 'vitest';
import { forma, ladnie, plnZTekstu, pozostalo, rozliczenie, slug, slugAuta } from '../src/lib/format';

describe('plnZTekstu', () => {
  it('wyciąga złotówki z tekstów Autoroli', () => {
    expect(plnZTekstu('45 000 DKK (26 690 PLN)')).toBe(26690);
    expect(plnZTekstu('PLN 26 096')).toBe(26096);
    expect(plnZTekstu('100 EUR (443 PLN)')).toBe(443);
    expect(plnZTekstu('45 000 DKK')).toBeNull();
    expect(plnZTekstu(null)).toBeNull();
  });
});

describe('teksty', () => {
  it('slug bez polskich znaków', () => expect(slug('Škoda Octavia Kombi – łódź')).toBe('skoda-octavia-kombi-lodz'));
  it('adres auta: marka, model i rocznik bez powtórzeń', () => {
    expect(slugAuta('Ford', 'Kuga', 2022)).toBe('ford-kuga-2022');
    expect(slugAuta('DS', 'DS 7 Crossback', 2021)).toBe('ds-7-crossback-2021');
    expect(slugAuta('DS', 'DS7', 2022)).toBe('ds-7-2022');
    expect(slugAuta('Mazda', 'Mazda3 Hatchback', 2020)).toBe('mazda-3-hatchback-2020');
    expect(slugAuta('Opel', 'Combo Combo Life', 2021)).toBe('opel-combo-life-2021');
    expect(slugAuta('Mercedes-Benz', 'CLA Shooting Brake', 2023)).toBe('mercedes-benz-cla-shooting-brake-2023');
    expect(slugAuta('Ford', 'Transit Custom 340L FOU LWB DSL 2018', 2018)).toBe('ford-transit-custom-340l-fou-lwb-dsl-2018');
    expect(slugAuta('Škoda', 'Octavia', null)).toBe('skoda-octavia');
    const dlugi = slugAuta('Land Rover', 'Range Rover Evoque Diesel Dynamic HSE Black Edition Autobiography Long', 2019);
    expect(dlugi.length).toBeLessThanOrEqual(70);
    expect(dlugi).not.toMatch(/-$/);
    expect(dlugi).toMatch(/-2019$/);
    expect(slugAuta('', '', null)).toBe('auto');
  });
  it('ładne nazwy z WIELKICH LITER, skróty zostają', () => {
    expect(ladnie('FORD TRANSIT CUSTOM')).toBe('Ford Transit Custom');
    expect(ladnie('VW GOLF GTI')).toBe('VW Golf GTI');
    expect(ladnie('Mercedes-Benz')).toBe('Mercedes-Benz');
  });
  it('odmiana liczebników', () => {
    expect(forma(1, 'auto', 'auta', 'aut')).toBe('auto');
    expect(forma(3, 'auto', 'auta', 'aut')).toBe('auta');
    expect(forma(12, 'auto', 'auta', 'aut')).toBe('aut');
    expect(forma(22, 'auto', 'auta', 'aut')).toBe('auta');
    expect(forma(25, 'auto', 'auta', 'aut')).toBe('aut');
  });
  it('odliczanie', () => {
    const now = new Date('2026-12-09T10:00:00Z');
    expect(pozostalo(new Date('2026-12-09T12:03:04Z'), now)).toBe('02:03:04');
    expect(pozostalo(new Date('2026-12-11T12:00:00Z'), now)).toBe('2 d 02:00:00');
    expect(pozostalo(new Date('2026-12-09T09:00:00Z'), now)).toBe('zakończona');
  });
});

describe('rozliczenie (jak w generuj_oferte.py)', () => {
  it('rozpoznaje rodzaj ceny z kategorii aukcji', () => {
    expect(rozliczenie('Samochody osobowe zwolnione z VAT').krotko).toBe('VAT marża');
    expect(rozliczenie('Samochody ciężarowe/transportowe without Danish tax cena netto').krotko).toBe('netto + VAT');
    expect(rozliczenie('Samochody osobowe cena brutto (19%)').krotko).toBe('brutto (VAT 19%)');
    expect(rozliczenie(null).krotko).toBe('');
  });
});
