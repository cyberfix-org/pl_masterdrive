const nf = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });

export const liczba = (n: number | null | undefined): string => (n == null ? '–' : nf.format(n));
export const zl = (n: number | null | undefined): string => (n == null ? '–' : `${nf.format(n)} zł`);

/** „45 000 DKK (26 690 PLN)” -> 26690; „PLN 26 096” -> 26096. */
export function plnZTekstu(text: unknown): number | null {
  if (typeof text !== 'string') return null;
  const m = text.match(/([\d\s  .,]+)\s*PLN/) || text.match(/PLN\s*([\d\s  .,]+)/);
  if (!m) return null;
  const n = Number(m[1].replace(/[\s  .]/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

export function slug(text: string): string {
  const map: Record<string, string> = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z', ø: 'o', å: 'a', æ: 'ae', ä: 'a', ö: 'o', ü: 'u', ß: 'ss' };
  return text
    .toLowerCase()
    .replace(/[ąćęłńóśźżøåæäöüß]/g, (c) => map[c] ?? c)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

/**
 * Część adresu strony auta po numerze aukcji: marka, model i rocznik, np. „ford-kuga-2022”.
 * Bez marki powtórzonej w modelu („DS DS 7” -> „ds-7”, „Mazda Mazda3” -> „mazda-3”), bez powtórzonych
 * słów („Combo Combo Life”) i bez rocznika wpisanego w model – rocznik auta idzie na koniec.
 * Najwyżej ok. 70 znaków, ucięte na granicy słowa.
 */
export function slugAuta(marka: string, model: string, rok: number | null): string {
  const m = slug(marka);
  let reszta = slug(model);
  if (m && (reszta === m || reszta.startsWith(`${m}-`))) reszta = reszta.slice(m.length).replace(/^-/, '');
  else if (m && new RegExp(`^${m}\\d`).test(reszta)) reszta = reszta.slice(m.length); // „mazda3” -> „3”
  const slowa: string[] = [];
  for (const w of [m, ...reszta.split('-')].filter(Boolean)) {
    if (/^(19|20)\d{2}$/.test(w) && rok) continue;
    if (w !== slowa.at(-1)) slowa.push(w);
  }
  // rocznik zawsze na końcu – miejsce na niego rezerwujemy przed ucięciem długiej nazwy
  const limit = rok ? 70 - 5 : 70;
  let out = '';
  for (const w of slowa) {
    if (out && out.length + 1 + w.length > limit) break;
    out = out ? `${out}-${w}` : w;
  }
  if (rok) out = out ? `${out}-${rok}` : String(rok);
  return out || 'auto';
}

/** „FORD TRANSIT CUSTOM” -> „Ford Transit Custom”; skróty (VW, BMW, GTI) zostają. */
export function ladnie(text: string | null | undefined): string {
  if (!text) return '';
  if (text !== text.toUpperCase()) return text;
  return text
    .split(/(\s+|-)/)
    .map((w) => (w.length <= 3 && /^[A-Z0-9]+$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join('');
}

const tz = 'Europe/Warsaw';
export const dataGodzina = (d: Date): string =>
  new Intl.DateTimeFormat('pl-PL', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
export const dzien = (d: Date): string =>
  new Intl.DateTimeFormat('pl-PL', { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric' }).format(d);

/** Pozostały czas jako tekst startowy (dalej odlicza skrypt w przeglądarce). */
export function pozostalo(end: Date | null, now = new Date()): string {
  if (!end) return '';
  let s = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
  if (s === 0) return 'zakończona';
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return d > 0 ? `${d} d ${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

/** Krótko, ile zostało: „za 40 min”, „za 5 h”, „za 2 dni”. */
export function zaIle(end: Date, now = new Date()): string {
  const min = Math.round((end.getTime() - now.getTime()) / 60000);
  if (min <= 0) return 'zakończona';
  if (min < 60) return `za ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `za ${h} h`;
  const d = Math.round(h / 24);
  return `za ${d} ${forma(d, 'dzień', 'dni', 'dni')}`;
}
export function forma(n: number, jedna: string, kilka: string, wiele: string): string {
  if (n === 1) return jedna;
  const r10 = n % 10;
  const r100 = n % 100;
  return r10 >= 2 && r10 <= 4 && !(r100 >= 12 && r100 <= 14) ? kilka : wiele;
}

export const KRAJE: Record<string, { kod: string; flaga: string }> = {
  Dania: { kod: 'DK', flaga: '🇩🇰' },
  Niemcy: { kod: 'DE', flaga: '🇩🇪' },
  Austria: { kod: 'AT', flaga: '🇦🇹' },
  Holandia: { kod: 'NL', flaga: '🇳🇱' },
  Belgia: { kod: 'BE', flaga: '🇧🇪' },
  Francja: { kod: 'FR', flaga: '🇫🇷' },
  Hiszpania: { kod: 'ES', flaga: '🇪🇸' },
  Szwecja: { kod: 'SE', flaga: '🇸🇪' },
  Włochy: { kod: 'IT', flaga: '🇮🇹' },
  Norwegia: { kod: 'NO', flaga: '🇳🇴' },
  Finlandia: { kod: 'FI', flaga: '🇫🇮' },
  Polska: { kod: 'PL', flaga: '🇵🇱' },
};
export const kodKraju = (kraj: string | null | undefined): string =>
  (kraj && KRAJE[kraj]?.kod) || (kraj ? kraj.slice(0, 2).toUpperCase() : '');

export function paliwo(text: string | null | undefined): string {
  if (!text) return '';
  const t = text.toLowerCase();
  if (t.includes('elektr')) return 'Elektryczny';
  if (t.includes('plug')) return 'Hybryda plug-in';
  if (t.includes('hybr')) return 'Hybryda';
  if (t.includes('diesel')) return 'Diesel';
  if (t.includes('benz') || t.includes('petrol')) return 'Benzyna';
  if (t.includes('lpg') || t.includes('cng') || t.includes('gaz')) return 'Gaz';
  return text;
}

export function skrzynia(text: string | null | undefined): string {
  if (!text) return '';
  const t = text.toLowerCase();
  if (t.startsWith('automat')) return 'Automat';
  if (t.startsWith('ręczn') || t.startsWith('manual')) return 'Manualna';
  return text;
}

/** Sposób rozliczenia ceny z kategorii aukcji (tak jak w generuj_oferte.py). */
export function rozliczenie(kategoria: string | null | undefined): { krotko: string; opis: string } {
  const k = (kategoria || '').toLowerCase();
  if (k.includes('zwolnion')) return { krotko: 'VAT marża', opis: 'Faktura VAT-marża – bez VAT od ceny auta' };
  if (k.includes('netto')) return { krotko: 'netto + VAT', opis: 'Cena netto – do całości doliczany jest VAT 23%' };
  const m = k.match(/brutto \((\d+)%\)/);
  if (m) return { krotko: `brutto (VAT ${m[1]}%)`, opis: `Cena zawiera VAT ${m[1]}% kraju sprzedawcy` };
  return { krotko: '', opis: '' };
}

export const osobowe = (kategoria: string | null | undefined): boolean => !/ciężarow|transportow/i.test(kategoria || '');
