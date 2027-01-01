/**
 * Odliczanie do końca aukcji we wszystkich elementach [data-koniec="ISO"]. Strona jest publikowana
 * co jakiś czas, więc aukcja może skończyć się między publikacjami: elementy [data-do-konca="ISO"]
 * (formularz oferty, przycisk) chowamy po końcu, a [data-po-koncu="ISO"] (komunikat) wtedy pokazujemy.
 */
const wszystkie = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel));
const pad = (n: number) => String(n).padStart(2, '0');

// elementy szukamy przy każdym tyknięciu – lista /aukcje dokłada karty przy zmianie strony
function tick() {
  const now = Date.now();
  for (const el of wszystkie('[data-koniec]')) {
    const end = Date.parse(el.dataset.koniec || '');
    if (!Number.isFinite(end)) continue;
    let s = Math.max(0, Math.floor((end - now) / 1000));
    const chip = el.closest('.chip, [data-urgency]');
    chip?.classList.toggle('is-urgent', s > 0 && s < 3 * 3600);
    if (s === 0) {
      el.textContent = 'zakończona';
      continue;
    }
    const d = Math.floor(s / 86400);
    s -= d * 86400;
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    el.textContent = d > 0 ? `${d} d ${pad(h)}:${pad(m)}${'short' in el.dataset ? '' : ':' + pad(sec)}` : `${pad(h)}:${pad(m)}:${pad(sec)}`;
  }
}
function koniecAukcji() {
  const now = Date.now();
  const minal = (iso?: string) => {
    const t = Date.parse(iso || '');
    return Number.isFinite(t) && t <= now;
  };
  wszystkie('[data-do-konca]').forEach((el) => (el.hidden = minal(el.dataset.doKonca)));
  wszystkie('[data-po-koncu]').forEach((el) => (el.hidden = !minal(el.dataset.poKoncu)));
}

if (document.querySelector('[data-koniec], [data-do-konca], [data-po-koncu], template[data-reszta]')) {
  tick();
  koniecAukcji();
  setInterval(() => {
    tick();
    koniecAukcji();
  }, 1000);
}
