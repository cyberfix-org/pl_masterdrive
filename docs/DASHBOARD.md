# Cockpit „363 Car & Social Club” (`/dashboard`)

Interaktywny, jednoekranowy **„digital cockpit”** w stylu luksusowego klubu motoryzacyjnego –
wzorowany na [363sudbury.com/dashboard](https://363sudbury.com/dashboard/).

> Trasa: **`/dashboard`** · Stack: React (island) + **Framer Motion** w projekcie Astro.

## Idea

- **Brak klasycznego przewijania** – `overflow: hidden` na `body`. Cała nawigacja odbywa
  się przez przejścia stanów (skala, opacity, blur, stagger kafelków).
- **Dwa stany** zarządzane jednym booleanem `isExplored`:
  1. **Landing** – ciemny, kinowy ekran: lokalizacja + pogoda, nazwa marki, nagłówek
     *„Where passion takes the wheel”*, podtekst oraz przyciski **Member Login** i **Explore**.
  2. **Dashboard (bento)** – po kliknięciu **Explore** płynnie pojawia się siatka kafelków:
     - **What is 363?** (duży kafel + logo/przycisk powrotu),
     - **Social Amenities**, **Vehicle Amenities**,
     - pasek **social + pogoda** (Instagram, Facebook, „Light rain · 16°C”),
     - **Car of the Month** (296 GTB / Mustang Shelby),
     - akcje: **Become a Member**, **Upcoming Events**, **Rent the Space**.

## Animacja przejścia

Realizowana przez `AnimatePresence` (Framer Motion) z miękkimi krzywymi (power3-style
cubic-bezier `[0.22, 1, 0.36, 1]` oraz `[0.83, 0, 0.17, 1]`):

- **Landing → Dashboard:** nagłówek rozmywa się (`blur`) i odjeżdża w dół, cały ekran
  delikatnie się skaluje i wygasza; jednocześnie kafelki dashboardu wjeżdżają
  **kaskadowo** (`staggerChildren`) z dołu, z lekkim skalowaniem i odostrzeniem.
- **Powrót:** kliknięcie logo **363** (lewy górny kafel) lub przycisku **← Back** (mobile)
  odwraca przejście do ekranu startowego.

## Personalizacja

Cała treść i obrazy są w [`src/components/dashboard/data.ts`](../src/components/dashboard/data.ts):
nazwa marki, lokalizacja/pogoda, nagłówek hero, Car of the Month, kafle amenities, akcje
oraz linki social. Każdy kafel ma **gradientowy fallback**, więc wygląda dobrze nawet bez
wczytanego zdjęcia (obrazy to zewnętrzne URL-e – podmień na własne lub na pliki z `public/`).

- Kolor akcentu: stała `ACCENT` w [`Cockpit.tsx`](../src/components/dashboard/Cockpit.tsx).
- Ikony: lekkie, własne SVG w [`icons.tsx`](../src/components/dashboard/icons.tsx) (bez zależności).
- **Member Login** prowadzi do panelu CMS (`/admin/login`).

## Dostępność / wydajność

- Respektuje `prefers-reduced-motion` (wyłącza blur/scale przy przejściach).
- Komponent ładowany jako wyspa `client:load`; reszta serwisu pozostaje statyczna/SSR.
