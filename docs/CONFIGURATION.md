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
| `PUBLIC_ACCENT_COLOR` | `#d4ff3a` | Kolor akcentu (HEX). |
| `DEPLOY_TARGET` | `node` | Adapter wdrożenia: `node` lub `netlify`. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | – | Dane konta dla `npm run admin:create`. |

## 🕹️ Strona główna – cockpit

Stroną główną (`/`) jest interaktywny **cockpit** (React + Framer Motion) z animowanym
**tłem wideo** i przejściem Landing → Dashboard. Konfiguracja treści, linków kafelków oraz
pliku wideo: patrz [`docs/DASHBOARD.md`](DASHBOARD.md) i
[`src/components/dashboard/data.ts`](../src/components/dashboard/data.ts).

## 🎨 Kolor akcentu (`PUBLIC_ACCENT_COLOR`)

Pojedyncza zmienna steruje kolorem przycisków, akcentów i podświetleń w całym serwisie:

```bash
PUBLIC_ACCENT_COLOR=#22c55e   # np. zielony
```

Kolor jest wstrzykiwany do `<html style="--accent: ...">` i używany w stylach
przez `var(--accent)`. Domyślny akcent MasterDrive to lime `#d4ff3a` (spójny z cockpitem).
Akcent cockpitu definiuje stała `ACCENT` w `src/components/dashboard/Cockpit.tsx`.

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
