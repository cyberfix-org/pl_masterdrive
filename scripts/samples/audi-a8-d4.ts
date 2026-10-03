/**
 * Przykładowe auto z ogłoszenia MasterDrive na Autoplac.pl
 * (https://autoplac.pl/oferta/audi/a8/d4-4-2-2010r-tdi-v8-350km-sprowadzony-sprawny-wersja-eu-8226-1649-YX).
 * Zdjęcia: public/samples/audi-a8-d4/01–18.webp.
 */
import type { CarInput } from '../../src/lib/cars';

const photos = Array.from({ length: 18 }, (_, i) => `/samples/audi-a8-d4/${String(i + 1).padStart(2, '0')}.webp`);

export const audiA8D4: CarInput = {
  brand: 'Audi',
  model: 'A8 4.2 TDI V8 quattro',
  year: 2010,
  price: 32900,
  currency: 'PLN',
  mileage: 285000,
  power: 350, // 258 kW
  engine: '4.2 TDI V8 (4134 cm³)',
  fuel: 'diesel',
  transmission: 'automatyczna',
  bodyType: 'sedan',
  drivetrain: 'AWD',
  color: 'Srebrny',
  vin: 'WAUZZZ4H7BN008889',
  published: true,
  images: photos,
  features: [
    'Bluetooth',
    'Gniazdo USB',
    'Zestaw głośnomówiący',
    'Radio fabryczne',
    'ABS',
    'ESP',
    'Uchwyty ISOFIX',
    'Poduszka powietrzna pasażera',
    'Komputer pokładowy',
    'Nawigacja satelitarna',
    'Skórzana tapicerka',
    'Szyberdach',
    'Podłokietniki przednie',
    'Podgrzewana przednia szyba',
    'Ogrzewanie postojowe',
    'Podgrzewana kierownica',
    'Reflektory biksenonowe',
    'Dynamiczne światła doświetlające zakręty',
    'Kierownica wielofunkcyjna',
    'Elektryczne szyby przednie',
    'Elektryczne lusterka',
    'Lusterka składane elektrycznie',
    'Centralny zamek',
    'Czujniki parkowania tył',
    'Kamera cofania',
    'Czujnik deszczu',
    'Czujnik martwego pola',
    'System start-stop',
    'Keyless entry',
    'Wspomaganie kierownicy',
    'Podgrzewany fotel kierowcy',
    'Elektrycznie ustawiany fotel pasażera',
    'Elektrycznie sterowana klapa bagażnika',
    'Ekran dotykowy',
    'System nagłośnienia',
  ],
  description: `Audi A8 4.2 TDI V8 quattro — sprowadzony, sprawny, wersja EU.

Wyposażenie:

Komfort i wnętrze
• Gniazdo 12V, gniazdo 230V do zasilania urządzeń
• Schowki w drzwiach, podłokietnikach przednich, podłokietnikach tylnych (dzielony, składany)
• Klimatyzacja komfortowa 4-strefowa (z niezależną wentylacją i regulacją zależną od nasłonecznienia)
• Ogrzewanie/wentylacja postojowa ze zdalnym sterowaniem
• Elektrycznie regulowana kolumna kierownicy (wysokość/odległość) z funkcją auto wsiadania/wysiadania
• Pamięć ustawień foteli przednich (Memory)
• Lampki do czytania i lusterko kosmetyczne z tyłu
• Elektryczne rolety przeciwsłoneczne na tylnej szybie i szybach bocznych
• Uchwyty na napoje z przodu i z tyłu (po dwa)
• Zestaw narzędzi pokładowych

Fotele i tapicerka
• Skóra Valcona (fotele standardowe)
• Podgrzewane fotele przód i tył
• Wentylacja i masaż foteli przednich
• Pamięć ustawień foteli przednich

Multimedia i łączność
• System MMI z nawigacją plus (MMI touch)
• Ekran informacyjny kierowcy 7”
• Nagłośnienie Bose Surround Sound / Audi Soundsystem
• Bluetooth (telefon online)
• Cyfrowy odbiór TV
• Napęd Single-DVD
• Radio wysokiej klasy

Bezpieczeństwo i asystenci
• Poduszki powietrzne: czołowe, boczne przód/tył, kurtynowe
• ABS, ASR, ESP, elektroniczna blokada różnicowa (EDS)
• Audi pre sense basic, asystent ruszania
• Czujnik deszczu i światła
• Alarm z zabezpieczeniem przed odholowaniem
• Czujniki parkowania przód/tył + kamera cofania
• Elektryczny hamulec postojowy z asystentem ruszania na wzniesieniu
• Pasy bezpieczeniowe 3-punktowe z napinaczami odwracalnymi
• Koła z śrubami zabezpieczającymi przed kradzieżą
• Zestaw naprawczy do opon, czujnik ciśnienia w oponach

Oświetlenie
• Reflektory ksenonowe plus (doświetlanie zakrętów)
• Oświetlenie LED wewnątrz (biel chłodna) i na zewnątrz (lampy tylne LED, kierunkowskazy w lusterkach)
• Adaptacyjne światła (auto-regulacja zasięgu)
• Adaptacyjne światło hamowania
• Ambient lighting

Nadwozie i konstrukcja
• Konstrukcja Audi Space Frame (ASF)
• Felgi aluminiowe odlewane, wzór 5-ramienny, 9J x 19”, opony 255/45 R19
• Dach panoramiczny szklany, elektrycznie otwierany
• Lakier metalik/perłowy, 2-warstwowy
• Szyby termoizolacyjne, zielone przyciemnienie
• Szyba przednia ze szkła warstwowego z ogrzewaniem

Napęd i jezdnia
• Quattro z blokadą sportową i Dynamiklenkung (aktywne skrętne koła)
• Skrzynia Tiptronic 8-biegowa
• Zawieszenie pneumatyczne adaptacyjne (Adaptive air suspension)
• Audi drive select (tryby jazdy)
• Rekuperacja energii hamowania
• Silnik: 4.134 cm³ / 258 kW (diesel)

Wykończenie
• Dekoracyjne wstawki: drewno wiąz (jesion), orzech, aluminium szczotkowane/wysoki połysk
• Wielofunkcyjna kierownica skórzana (4-ramienna), podgrzewana, z łopatkami zmiany biegów
• Dywaniki welurowe dopasowane kolorystycznie
• Pakiet niepalący
• Dźwignia zmiany biegów w drewnie/skórze (shift-by-wire)

Pozostałe
• ISOFIX na tylnych fotelach zewnętrznych
• Tempomat (Geschwindigkeitsregelanlage)
• Siatka bagażnika, elektrycznie otwierana/zamykana klapa bagażnika
• Pakiet bagażnika (haki, organizacja)
• Zestaw pierwszej pomocy w podłokietniku tylnym

Cena + koszt akcyzy (ok. 3500 PLN)

Numer oferty: AKL18K49W`,
};
