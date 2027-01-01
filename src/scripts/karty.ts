/**
 * Karty aut: drugie zdjęcie (pokazywane po najechaniu myszką) pobieramy dopiero przy pierwszym
 * najechaniu – na telefonie nie pobiera się wcale, a na liście nie zabiera łącza pierwszym zdjęciom.
 */
if (matchMedia('(hover: hover)').matches) {
  document.addEventListener(
    'pointerover',
    (e) => {
      const karta = (e.target as Element | null)?.closest?.('.car-card');
      const img = karta?.querySelector<HTMLImageElement>('img.alt[data-src]');
      if (!img) return;
      img.srcset = img.dataset.srcset || '';
      img.src = img.dataset.src || '';
      delete img.dataset.src;
    },
    { passive: true },
  );
}
