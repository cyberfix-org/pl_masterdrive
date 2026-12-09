import { describe, expect, it } from 'vitest';
import { criteriaWhere, parseDamages, parseFilters, whereFor } from '../src/lib/cars';
import { connectionConfig } from '../src/lib/db';

describe('parseDamages', () => {
  const text =
    'Miejscowość: Is the car drivable, Typ: Tak; Miejscowość: Kluczyk, Typ: Brak.; ' +
    'Miejscowość: Światła tylne prawe, Typ: Dziura, Zaawansowanie: Kategoria: Potrzebna wymiana, Status: Raportowanie wymagane, Zdjęcia: 5cc1; ' +
    'Miejscowość: Błotnik tylny prawy, Typ: Wgniecenie, Zaawansowanie: Kategoria: Naprawa/Farba w sprayu, Zdjęcia: 3650; 511e; ' +
    'Miejscowość: Kabina, Tobaksrygning; Typ: Wgniecenie, Zaawansowanie: Kategoria: Można szybko naprawić';
  const r = parseDamages(text);
  it('jezdność i kluczyki osobno', () => {
    expect(r.drivable).toBe('Tak');
    expect(r.keys).toBe('Brak');
  });
  it('uszkodzenia z miejscem, typem i oceną', () => {
    expect(r.damages).toEqual([
      { miejsce: 'Światła tylne prawe', typ: 'Dziura', ocena: 'Potrzebna wymiana' },
      { miejsce: 'Błotnik tylny prawy', typ: 'Wgniecenie', ocena: 'Naprawa/Farba w sprayu' },
      { miejsce: 'Kabina, Tobaksrygning', typ: '', ocena: '' },
      { miejsce: 'Inne', typ: 'Wgniecenie', ocena: 'Można szybko naprawić' },
    ]);
  });
  it('pusty opis', () => expect(parseDamages(undefined).damages).toEqual([]));
});

describe('filtry listy', () => {
  it('odrzuca śmieci i ustawia domyślne', () => {
    const f = parseFilters(new URLSearchParams('marka=Ford&od=abc&cena=80 000&sort=;drop&strona=-3'));
    expect(f.marka).toBe('Ford');
    expect(f.rocznikOd).toBeUndefined();
    expect(f.cenaDo).toBe(80000);
    expect(f.sort).toBe('koniec');
    expect(f.strona).toBe(1);
  });
  it('wartości idą jako parametry, numeracja się zgadza', () => {
    const { sql, params } = whereFor({ marka: 'Ford', model: 'Transit', cenaDo: 50000, szukaj: '100% custom' });
    expect(params).toEqual(['Ford', 'Transit', 50000, '%100\\%%', '%custom%']);
    expect(sql).toContain('$1');
    expect(sql).toContain('$5');
    expect(sql).not.toContain('Ford');
  });
  it('kryteria powiadomień: model po słowie, nie po fragmencie', () => {
    const { sql, params } = criteriaWhere({ marka: 'Ford', model: 'Transit', rocznikOd: 2019, cenaDo: 90000 });
    expect(sql).toContain("lower(model) like $2 || ' %'");
    expect(params).toEqual(['Ford', 'transit', 2019, 90000]);
  });
});

describe('connectionConfig', () => {
  it('adres URL', () =>
    expect(connectionConfig('postgres://u:p@db:5432/autorola')).toEqual({ connectionString: 'postgres://u:p@db:5432/autorola' }));
  it('format libpq ze scrapera', () => {
    expect(connectionConfig("host=127.0.0.1 port=5433 dbname=autorola user=autorola password='a b\\'c'")).toEqual({
      host: '127.0.0.1',
      port: 5433,
      database: 'autorola',
      user: 'autorola',
      password: "a b'c",
    });
  });
  it('bez ustawienia – czytelny błąd', () => expect(() => connectionConfig('')).toThrow(/DATABASE_URL/));
});
