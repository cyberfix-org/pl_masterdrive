# Cockpit MasterDrive (strona główna `/`)

Interaktywny, jednoekranowy **„digital cockpit”** w stylu luksusowego klubu motoryzacyjnego
(inspiracja: 363sudbury.com). Jest to **strona główna** serwisu (`/`). Adres `/dashboard`
przekierowuje (301) na `/`.

> Stack: React (island `client:load`) + **Framer Motion** w projekcie Astro.

## Idea

- **Brak klasycznego przewijania** – `overflow: hidden` na `body`. Nawigacja odbywa się
  przez przejścia stanów (skala, opacity, blur, kaskada kafelków).
- **Dwa stany** zarządzane jednym booleanem `isExplored`:
  1. **Landing** – ciemny ekran z **animowanym tłem wideo**, lokalizacją + pogodą, nazwą
     marki, nagłówkiem *„Where passion takes the wheel”*, podtekstem oraz przyciskami
     **Member Login** (→ `/admin/login`) i **Explore**.
  2. **Dashboard (bento)** – po kliknięciu **Explore** pojawia się siatka kafelków, każdy
     z linkiem do podstrony:

     | Kafel | Prowadzi do |
     | --- | --- |
     | **Samochody na sprzedaż** (duży) | `/cars` |
     | **Sprzedane** | `/cars?status=sold` |
     | **O Nas** | `/about` |
     | **Auto miesiąca** | wyróżnione auto z bazy → `/cars/<slug>` |
     | **Kontakt** | `/about#kontakt` |
     | **Nasze usługi** | `/about#uslugi` |
     | **FAQ** | `/about#faq` |
     | Instagram / Facebook | linki social |

     Logo **MD** (lewy górny kafel) oraz przycisk **← Wróć** (mobile) wracają do ekranu startowego.

## Tło wideo

Sekcja startowa odtwarza zapętlone wideo: `public/hero-bg.webm` (`autoplay`, `muted`,
`loop`, `playsInline`) z gradientowym fallbackiem i `poster` na wypadek braku obsługi WebM.
Wideo jest wyłączane przy `prefers-reduced-motion`.

**Podmiana na własne wideo:** podmień plik [`public/hero-bg.webm`](../public/hero-bg.webm)
(opcjonalnie dodaj `hero-bg.mp4` jako drugie `<source>` w `Cockpit.tsx` dla starszego Safari).
Ścieżka i poster konfigurowane są w [`data.ts`](../src/components/dashboard/data.ts) (`heroVideo`).

Dołączone wideo to lekki (~170 KB) generowany loop. Można je odtworzyć skryptem:

```bash
node scripts/gen-hero-video.mjs | ffmpeg -f image2pipe -c:v mjpeg -r 24 -i - \
  -vf format=yuv420p -c:v libvpx -b:v 1300k -an public/hero-bg.webm
# (lub: node scripts/gen-hero-video.mjs > frames.mjpeg, a potem ffmpeg -i frames.mjpeg ...)
```

## Animacja przejścia

`AnimatePresence` (Framer Motion) z miękkimi krzywymi power3-style
(`cubic-bezier(0.22, 1, 0.36, 1)` oraz `(0.83, 0, 0.17, 1)`):

- **Landing → Dashboard:** nagłówek rozmywa się (`blur`) i odjeżdża w dół, ekran skaluje się
  i wygasza; jednocześnie kafelki wjeżdżają **kaskadowo** (`staggerChildren`) z dołu.
- **Powrót:** kliknięcie logo **MD** lub przycisku **← Wróć** odwraca przejście.

## Personalizacja

- Treść, obrazy i **linki kafelków**: [`src/components/dashboard/data.ts`](../src/components/dashboard/data.ts).
- „Auto miesiąca” pobierane jest dynamicznie z bazy (wyróżnione auto) w [`src/pages/index.astro`](../src/pages/index.astro).
- Kolor akcentu: stała `ACCENT` w [`Cockpit.tsx`](../src/components/dashboard/Cockpit.tsx)
  (spójny z motywem reszty serwisu — `PUBLIC_ACCENT_COLOR`, domyślnie lime `#d4ff3a`).
- Member Login → panel CMS (`/admin/login`).

## Spójność z resztą serwisu

Podstrony `/cars`, `/cars?status=sold`, `/about` używają tego samego ciemnego motywu i
akcentu (lime). Nawigacja zawiera link **← Cockpit** powrotu do strony głównej oraz
przełącznik **Na sprzedaż / Sprzedane**.
