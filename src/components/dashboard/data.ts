/**
 * Treści i konfiguracja cockpitu MasterDrive.
 * Obrazy są zewnętrznymi URL-ami (Unsplash) z gradientowym fallbackiem w tle kafelka.
 * Każdy kafel ma `href` prowadzący do właściwej podstrony serwisu.
 */

export const brand = {
  short: 'MD',
  name: 'MasterDrive',
};

export const location = {
  city: 'Warszawa, PL',
  condition: 'Light rain',
  temp: 16,
};

export const hero = {
  headline: 'Where passion takes the wheel',
  subtext:
    'Ekskluzywne samochody premium, sportowe i kolekcjonerskie — każde z pełną historią i gwarancją jakości. MasterDrive stawia Twój motoryzacyjny styl życia za kierownicą.',
};

/** Duży kafel-flagowiec → cała oferta. */
export const flagship = {
  title: 'Samochody na sprzedaż',
  body:
    'Starannie wyselekcjonowana kolekcja aut premium. Przeglądaj pełną ofertę, filtruj po marce, cenie i roczniku.',
  href: '/cars',
  image:
    'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1600&q=80',
};

export const soldTile = {
  title: 'Sprzedane',
  href: '/cars?status=sold',
  image:
    'https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?auto=format&fit=crop&w=1000&q=80',
};

export const aboutTile = {
  title: 'O Nas',
  href: '/about',
  image:
    'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=1000&q=80',
};

/** Domyślne „auto miesiąca" (nadpisywane przez wyróżnione auto z bazy, jeśli istnieje). */
export const carOfMonth = {
  label: 'Auto miesiąca',
  title: '911 Turbo S',
  subtitle: 'Porsche',
  href: '/cars',
  image:
    'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1200&q=80',
};

export const actionTiles = [
  { id: 'contact', title: 'Kontakt', href: '/about#kontakt', icon: 'id' as const },
  { id: 'services', title: 'Nasze\nusługi', href: '/about#uslugi', icon: 'navigation' as const },
  { id: 'faq', title: 'FAQ', href: '/about#faq', icon: 'calendar' as const },
];

export const social = {
  instagram: 'https://instagram.com',
  facebook: 'https://facebook.com',
};

/** Tło wideo sekcji startowej (plik w /public). Poster = klatka zapasowa. */
export const heroVideo = {
  src: '/hero-bg.webm',
  poster:
    'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1600&q=60',
};
