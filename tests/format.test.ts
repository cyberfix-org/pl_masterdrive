import { describe, expect, it } from 'vitest';
import { forma, ladnie, plnZTekstu, pozostalo, rozliczenie, slug } from '../src/lib/format';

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
