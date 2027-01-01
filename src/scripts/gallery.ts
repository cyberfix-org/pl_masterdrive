/** Galeria auta: przełączanie zdjęć, miniatury, klawiatura, przesuwanie palcem i podgląd pełnoekranowy. */
import { fotoUrl, MINIATUR, type Szerokosc } from '../lib/foto';

document.querySelectorAll<HTMLElement>('[data-gallery]').forEach((root) => {
  const id = root.dataset.id;
  const photos: string[] = JSON.parse(root.dataset.photos || '[]');
  if (photos.length < 2) return;
  const main = root.querySelector<HTMLImageElement>('[data-main]')!;
  const index = root.querySelector<HTMLElement>('[data-index]');
  const thumbs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-thumb]'));
  const dialog = root.querySelector<HTMLDialogElement>('[data-lightbox]')!;
  const lbImg = root.querySelector<HTMLImageElement>('[data-lb-img]')!;
  const lbIndex = root.querySelector<HTMLElement>('[data-lb-index]');
  const src = (i: number, w: Szerokosc) => fotoUrl(id!, photos[i], w);
  let cur = 0;

  const preload = (i: number) => {
    const img = new Image();
    img.src = src((i + photos.length) % photos.length, 1000);
  };

  function show(i: number) {
    cur = (i + photos.length) % photos.length;
    main.classList.add('is-loading');
    const next = new Image();
    next.onload = next.onerror = () => {
      // wersja 480 px jest tylko dla zdjęć z miniaturą (pierwsze MINIATUR)
      main.srcset = `${cur < MINIATUR ? `${src(cur, 480)} 480w, ` : ''}${src(cur, 1000)} 1000w, ${src(cur, 1600)} 1600w`;
      main.src = src(cur, 1000);
      main.alt = main.alt.replace(/\d+$/, String(cur + 1));
      main.classList.remove('is-loading');
    };
    next.src = src(cur, 1000);
    if (index) index.textContent = String(cur + 1);
    thumbs.forEach((t, k) => t.setAttribute('aria-current', String(k === cur)));
    thumbs[cur]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    if (dialog.open) showLb();
    preload(cur + 1);
  }
  function showLb() {
    lbImg.src = src(cur, 1600);
    lbImg.alt = main.alt.replace(/\d+$/, String(cur + 1));
    if (lbIndex) lbIndex.textContent = String(cur + 1);
  }

  root.querySelector('[data-prev]')?.addEventListener('click', () => show(cur - 1));
  root.querySelector('[data-next]')?.addEventListener('click', () => show(cur + 1));
  thumbs.forEach((t) => t.addEventListener('click', () => show(Number(t.dataset.thumb))));
  root.querySelectorAll('[data-open]').forEach((b) =>
    b.addEventListener('click', () => {
      showLb();
      dialog.showModal();
    }),
  );
  main.addEventListener('click', () => {
    showLb();
    dialog.showModal();
  });
  root.querySelector('[data-close]')?.addEventListener('click', () => dialog.close());
  root.querySelector('[data-lb-prev]')?.addEventListener('click', () => show(cur - 1));
  root.querySelector('[data-lb-next]')?.addEventListener('click', () => show(cur + 1));
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  root.tabIndex = -1;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') show(cur - 1);
    if (e.key === 'ArrowRight') show(cur + 1);
  };
  root.addEventListener('keydown', onKey);
  dialog.addEventListener('keydown', onKey);

  // przesuwanie palcem
  let x0: number | null = null;
  const stage = root.querySelector<HTMLElement>('.gallery__stage')!;
  for (const el of [stage, dialog]) {
    el.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true });
    el.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  }
  preload(1);
});
