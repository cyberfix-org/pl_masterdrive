/**
 * Adresy pomniejszonych zdjęć aut. Pliki powstają przy publikacji (src/pages/foto/[id]/[w]/[file].ts),
 * więc szerokość jest w ścieżce, a nie w parametrze: /foto/27084646/1000/001.webp.
 * Moduł bez importów z serwera – używa go też galeria w przeglądarce.
 */

/** Miniatury i karty, galeria, pełny ekran. */
export const SZEROKOSCI = [480, 1000, 1600] as const;
export type Szerokosc = (typeof SZEROKOSCI)[number];

/** Miniatur pod galerią (tylko dla tylu pierwszych zdjęć robimy wersję 480 px). */
export const MINIATUR = 24;

/** Podgląd linku (Open Graph) – JPEG, bo nie każdy komunikator czyta WebP. */
export const OG_SZEROKOSC = 1200;

const rdzen = (plik: string) => plik.replace(/\.jpe?g$/i, '');

export const fotoUrl = (id: number | string, plik: string, w: Szerokosc): string => `/foto/${id}/${w}/${rdzen(plik)}.webp`;

export const fotoOg = (id: number | string, plik: string): string => `/foto/${id}/${OG_SZEROKOSC}/${rdzen(plik)}.jpg`;
