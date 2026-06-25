# Konfiguracja i personalizacja

Cała konfiguracja odbywa się przez **zmienne środowiskowe** (plik `.env`) oraz plik
[`src/config/site.ts`](../src/config/site.ts). Ponieważ strona renderowana jest po stronie
serwera (SSR), zmienne `PUBLIC_*` są odczytywane w **czasie działania** aplikacji – motyw,
animacje czy kolor akcentu można zmienić bez przebudowywania projektu (wystarczy zmienić
zmienną i zrestartować kontener / re-deploy).

## Zmienne środowiskowe

| Zmienna | Domyślnie | Opis |
| --- | --- | --- |
| `PUBLIC_SITE_URL` | `http://localhost:4321` | Publiczny adres (meta, OG, canonical). |
| `PUBLIC_SITE_NAME` | `MasterDrive` | Nazwa firmy (nagłówek, stopka, CMS). |
| `DATABASE_URL` | `file:./data/masterdrive.db` | Adres bazy (SQLite `file:` lub Turso `libsql:`). |
| `DATABASE_AUTH_TOKEN` | – | Token Turso (tylko dla bazy zdalnej). |
| `AUTH_SECRET` | – | **Wymagany.** Sekret do podpisu sesji (min. 16 znaków). |
| `TOTP_ISSUER` | `MasterDrive CMS` | Nazwa w aplikacji Google Authenticator. |
| `PUBLIC_HERO_ANIMATION` | `speedlines` | Animacja sekcji Hero (patrz niżej). |
| `PUBLIC_SECTION_TRANSITION` | `car` | Animacja przejścia między sekcjami. |
| `PUBLIC_ACCENT_COLOR` | `#e11d48` | Kolor akcentu (HEX). |
| `DEPLOY_TARGET` | `node` | Adapter wdrożenia: `node` lub `netlify`. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | – | Dane konta dla `npm run admin:create`. |

## 🎬 Animacja sekcji Hero (`PUBLIC_HERO_ANIMATION`)

Zmień jednym ustawieniem charakter animacji tła w sekcji powitalnej:

| Wartość | Efekt |
| --- | --- |
| `speedlines` | Pędzące smugi światła – efekt prędkości (domyślnie). |
| `road` | Nieskończona, przewijająca się droga z pasami w perspektywie 3D. |
| `particles` | Unoszące się cząsteczki / pył świetlny. |
| `wheel` | Obracająca się felga / koło samochodowe (SVG). |

```bash
PUBLIC_HERO_ANIMATION=wheel
```

> Implementacja: [`src/components/HeroAnimation.astro`](../src/components/HeroAnimation.astro).
> Aby dodać własny wariant, dopisz blok w tym komponencie oraz typ w `src/config/site.ts`.

## 🏁 Przejścia między sekcjami (`PUBLIC_SECTION_TRANSITION`)

Animowany separator wyświetlany między sekcjami, uruchamiany przy przewijaniu:

| Wartość | Efekt |
| --- | --- |
| `car` | Przejeżdżający samochodzik zostawiający „spaliny” (domyślnie). |
| `checker` | Przewijająca się szachownica (checker flag). |
| `flag` | Falująca flaga mety. |
| `none` | Subtelna cienka linia (bez animacji). |

```bash
PUBLIC_SECTION_TRANSITION=checker
```

> Implementacja: [`src/components/SectionTransition.astro`](../src/components/SectionTransition.astro).
> Komponent przyjmuje też prop `flip`, który odwraca kierunek jazdy samochodzika.

## 🎨 Kolor akcentu (`PUBLIC_ACCENT_COLOR`)

Pojedyncza zmienna steruje kolorem przycisków, akcentów, podświetleń i animacji:

```bash
PUBLIC_ACCENT_COLOR=#22c55e   # np. zielony
```

Kolor jest wstrzykiwany do `<html style="--accent: ...">` i używany w stylach
przez `var(--accent)`.

## 📝 Treści i dane firmy

Dane kontaktowe, tagline, opisy i linki społecznościowe znajdują się w
[`src/config/site.ts`](../src/config/site.ts):

```ts
export const siteConfig = {
  name: 'MasterDrive',
  tagline: 'Ekskluzywne samochody. Bezkompromisowa jakość.',
  contact: { phone: '+48 600 100 200', email: 'kontakt@masterdrive.pl', address: '...' },
  social: { instagram: '...', facebook: '...', youtube: '...' },
  ...
};
```

## 🖼️ Logo i favicon

- Favicon: [`public/favicon.svg`](../public/favicon.svg).
- Logo w nagłówku/stopce to inline SVG w `Navbar.astro` / `Footer.astro` – podmień na własne.

## 🅵 Czcionki

Domyślnie używane są **Inter** (tekst) i **Sora** (nagłówki) z Google Fonts –
zdefiniowane w `BaseLayout.astro` i `global.css` (`--font-sans`, `--font-display`).
