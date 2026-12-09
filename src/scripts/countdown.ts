/** Odliczanie do końca aukcji we wszystkich elementach [data-koniec="ISO"]. */
const els = Array.from(document.querySelectorAll<HTMLElement>('[data-koniec]'));
const pad = (n: number) => String(n).padStart(2, '0');

function tick() {
  const now = Date.now();
  for (const el of els) {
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
if (els.length) {
  tick();
  setInterval(tick, 1000);
}
