/**
 * Centralna konfiguracja wyglądu i treści strony.
 *
 * Wartości sterowane są zmiennymi środowiskowymi z prefiksem PUBLIC_,
 * dzięki czemu motyw można zmienić bez modyfikacji kodu (patrz docs/CONFIGURATION.md).
 */

export type HeroAnimation = 'speedlines' | 'road' | 'particles' | 'wheel';
export type SectionTransition = 'car' | 'checker' | 'flag' | 'none';

function env(key: string, fallback: string): string {
  // Strona renderowana jest po stronie serwera (SSR), dlatego najpierw czytamy
  // process.env (wartość RUNTIME – np. z docker-compose / Netlify), a dopiero
  // potem import.meta.env (wartość wstrzykiwana na etapie builda). Dzięki temu
  // motyw można zmienić zmienną środowiskową bez przebudowywania aplikacji.
  const fromProcess = typeof process !== 'undefined' ? process.env?.[key] : undefined;
  const fromImport = (import.meta as any).env?.[key];
  const value = fromProcess ?? fromImport ?? fallback;
  return (value === '' ? fallback : value) as string;
}

const heroAnimation = env('PUBLIC_HERO_ANIMATION', 'speedlines') as HeroAnimation;
const sectionTransition = env('PUBLIC_SECTION_TRANSITION', 'car') as SectionTransition;

export const siteConfig = {
  name: env('PUBLIC_SITE_NAME', 'MasterDrive'),
  tagline: 'Ekskluzywne samochody. Bezkompromisowa jakość.',
  description:
    'MasterDrive – salon ekskluzywnych samochodów. Starannie wyselekcjonowane auta premium, sportowe i kolekcjonerskie.',
  url: env('PUBLIC_SITE_URL', 'http://localhost:4321'),
  accentColor: env('PUBLIC_ACCENT_COLOR', '#e11d48'),
  contact: {
    phone: '+48 600 100 200',
    email: 'kontakt@masterdrive.pl',
    address: 'al. Jana Pawła II 22, 00-133 Warszawa',
    hours: 'pn–pt 9:00–19:00 · sob 10:00–16:00',
  },
  social: {
    instagram: 'https://instagram.com',
    facebook: 'https://facebook.com',
    youtube: 'https://youtube.com',
  },
  /** Animacja w sekcji Hero. Zmienna: PUBLIC_HERO_ANIMATION. */
  heroAnimation: (['speedlines', 'road', 'particles', 'wheel'] as const).includes(heroAnimation)
    ? heroAnimation
    : ('speedlines' as HeroAnimation),
  /** Animacja przejścia między sekcjami. Zmienna: PUBLIC_SECTION_TRANSITION. */
  sectionTransition: (['car', 'checker', 'flag', 'none'] as const).includes(sectionTransition)
    ? sectionTransition
    : ('car' as SectionTransition),
} as const;

export type SiteConfig = typeof siteConfig;
