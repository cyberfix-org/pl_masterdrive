/** Sprawdzanie pól formularzy – używa serwis zgłoszeń (src/lib/zgloszenia.ts). */

const EMAIL = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i;
export function email(v: string | undefined): string | null {
  const t = (v || '').trim().toLowerCase();
  return t.length <= 200 && EMAIL.test(t) ? t : null;
}

export const clean = (v: string | undefined, max: number): string | null => {
  const t = (v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return t ? t.slice(0, max) : null;
};

export const intOrNull = (v: string | undefined, min: number, max: number): number | null => {
  if (!v || !v.trim()) return null;
  const n = Number(v.replace(/[\s ]/g, ''));
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

/** Pułapka na boty: ukryte pole „strona_www” musi zostać puste, a formularz nie może przyjść szybciej niż 2 s po wyświetleniu. */
export function looksLikeBot(data: Record<string, string>, receivedAt = Date.now()): boolean {
  if (data.strona_www) return true;
  const t = Number(data.t);
  // ujemna różnica = zegar w komputerze klienta się spieszy – to nie bot
  const roznica = receivedAt - t;
  return Number.isFinite(t) && t > 0 && roznica >= 0 && roznica < 2000;
}
