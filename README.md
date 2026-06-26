# MasterDrive 🏎️

Nowoczesna strona z ogłoszeniami **ekskluzywnych samochodów** z wbudowanym CMS-em.
Wizytówka salonu premium: efektowna sekcja Hero z konfigurowalną animacją, animowane
przejścia między sekcjami, zaawansowana wyszukiwarka pojazdów oraz panel administracyjny
zabezpieczony logowaniem dwuetapowym (hasło + **Google Authenticator**).

Zbudowana w **Astro** (SSR) z bazą danych **libSQL/SQLite**. Gotowa do wdrożenia przez
**Docker Compose (Dokploy)** oraz **Netlify**.

![stack](https://img.shields.io/badge/Astro-7-orange) ![db](https://img.shields.io/badge/DB-libSQL%2FSQLite-blue) ![auth](https://img.shields.io/badge/2FA-Google%20Authenticator-green)

---

## ✨ Najważniejsze funkcje

- **Strona główna = interaktywny cockpit** (React + Framer Motion): pełnoekranowy układ bento
  bez przewijania, z **animowanym tłem wideo** i przejściem Landing → Dashboard. Kafle prowadzą
  do podstron (Na sprzedaż, Sprzedane, O Nas, Kontakt, Usługi, FAQ). Szczegóły: [`docs/DASHBOARD.md`](docs/DASHBOARD.md).
- **Przejrzysty, nowoczesny layout** w ciemnym, „premium” motywie z płynnymi przejściami.
- **Zmienny kolor akcentu** (`PUBLIC_ACCENT_COLOR`, domyślnie lime `#d4ff3a`) – cała kolorystyka jednym ustawieniem.
- **CMS z logowaniem 2FA** – hasło + jednorazowy kod TOTP (Google Authenticator / Authy / 1Password).
- **Zarządzanie ofertą** – dodawanie, edycja, usuwanie aut, statusy (opublikowane / wyróżnione / sprzedane).
- **Import z Excela/CSV** – jednym kliknięciem, z automatycznym rozpoznawaniem kolumn (PL/EN).
- **Zaawansowana wyszukiwarka** – po marce, modelu, cenie, roczniku, przebiegu, paliwie, nadwoziu + sortowanie i paginacja.
- **Publiczne API JSON** (`/api/cars`) do integracji.
- **Wdrożenie**: Docker Compose (Dokploy) lub Netlify (z bazą Turso).
- **Responsywność i dostępność** – pełne wsparcie urządzeń mobilnych oraz `prefers-reduced-motion`.

---

## 🚀 Szybki start (lokalnie)

Wymagania: **Node.js ≥ 22**.

```bash
# 1. Zainstaluj zależności
npm install

# 2. Skonfiguruj środowisko
cp .env.example .env
#   -> ustaw AUTH_SECRET (np. `openssl rand -base64 48`)

# 3. Zainicjalizuj bazę i (opcjonalnie) dodaj przykładowe auta
npm run setup        # = db:init + db:seed

# 4. Uruchom serwer deweloperski
npm run dev
```

Strona: <http://localhost:4321> · Panel CMS: <http://localhost:4321/admin>

Przy **pierwszym wejściu do `/admin`** utworzysz konto administratora i skonfigurujesz
Google Authenticator (kod QR). Alternatywnie utwórz konto z linii poleceń:

```bash
npm run admin:create -- admin@firma.pl twojeHaslo123
```

---

## 📦 Skrypty npm

| Skrypt | Opis |
| --- | --- |
| `npm run dev` | Serwer deweloperski (hot-reload). |
| `npm run build` | Build produkcyjny. |
| `npm run preview` | Podgląd buildu produkcyjnego. |
| `npm run setup` | Inicjalizacja bazy + przykładowe auta. |
| `npm run db:init` | Utworzenie struktury bazy (idempotentne). |
| `npm run db:seed` | Dodanie przykładowych aut. |
| `npm run db:studio` | Drizzle Studio (podgląd bazy w przeglądarce). |
| `npm run admin:create` | Utworzenie/zmiana konta administratora. |
| `npm run csv:import -- plik.csv` | Import aut z pliku CSV. |

---

## 🏗️ Architektura

```
src/
├── components/        # Komponenty UI (Hero, animacje, karty aut, wyszukiwarka...)
│   └── admin/         # Komponenty panelu (formularz auta)
├── config/site.ts     # Centralna konfiguracja (motyw, dane kontaktowe, animacje)
├── layouts/           # BaseLayout (publiczny) + AdminLayout (CMS)
├── lib/
│   ├── db/            # Drizzle ORM: schema + klient libSQL
│   ├── auth.ts        # Hasła (scrypt), sesje (JWT), TOTP (otplib)
│   ├── cars.ts        # Zapytania, wyszukiwarka, CRUD aut
│   ├── csv.ts         # Parser i import CSV
│   └── format.ts      # Formatowanie cen/liczb (pl-PL)
├── middleware.ts      # Ochrona panelu + obsługa logowania 2-etapowego
├── pages/
│   ├── index.astro    # Strona główna
│   ├── cars/          # Lista i szczegóły aut
│   ├── admin/         # Panel CMS
│   └── api/           # Endpointy (auth, cars, admin)
└── styles/global.css  # Style globalne + design tokeny (Tailwind v4)

scripts/               # init-db, seed, create-admin, import-csv
docs/                  # Pełna dokumentacja
```

**Stos technologiczny:** Astro 7 (SSR) · Tailwind CSS v4 · Drizzle ORM · libSQL/SQLite
(z opcją Turso) · otplib (TOTP) · jose (JWT) · papaparse (CSV) · qrcode.

---

## 🔐 Bezpieczeństwo (CMS)

- Hasła hashowane algorytmem **scrypt** (bez natywnych zależności).
- Sesje w podpisanym ciasteczku **JWT** (HttpOnly, SameSite=Lax, Secure w produkcji).
- Obowiązkowe **2FA (TOTP)** – logowanie dwuetapowe (hasło → kod z aplikacji).
- Ochrona **CSRF** (weryfikacja nagłówka Origin – wbudowana w Astro).
- Panel `/admin` i API `/api/admin/*` chronione przez middleware.

> **WAŻNE:** Ustaw silny, losowy `AUTH_SECRET` w środowisku produkcyjnym.

---

## 🕹️ Cockpit (strona główna `/`)

Stroną główną jest interaktywny **„digital cockpit"** w stylu klubu motoryzacyjnego
(inspiracja: 363sudbury.com) – pełnoekranowy układ bento bez przewijania, z animowanym tłem
wideo i płynnym przejściem **Landing → Dashboard** (React + Framer Motion). Kafle prowadzą do
podstron serwisu. Adres `/dashboard` przekierowuje na `/`. Szczegóły: [`docs/DASHBOARD.md`](docs/DASHBOARD.md).

## 📚 Dokumentacja

- [`docs/DASHBOARD.md`](docs/DASHBOARD.md) – interaktywny cockpit `/dashboard` (Framer Motion).
- [`docs/CONFIGURATION.md`](docs/CONFIGURATION.md) – konfiguracja, motyw, zmienne animacji.
- [`docs/CMS.md`](docs/CMS.md) – obsługa panelu, konta, 2FA, zarządzanie autami.
- [`docs/CSV_IMPORT.md`](docs/CSV_IMPORT.md) – format pliku CSV i import z Excela.
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) – wdrożenie: Docker/Dokploy oraz Netlify.

---

## 🌍 Wdrożenie w skrócie

**Docker / Dokploy:**
```bash
cp .env.example .env   # ustaw AUTH_SECRET, PUBLIC_SITE_URL
docker compose up -d --build
```

**Netlify:** połącz repozytorium, ustaw `DEPLOY_TARGET=netlify` oraz zmienne
(`AUTH_SECRET`, `DATABASE_URL=libsql://...`, `DATABASE_AUTH_TOKEN`) – szczegóły w
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## 📄 Licencja

Projekt przygotowany jako kompletna baza pod komercyjną wizytówkę salonu samochodowego.
Dostosuj dane kontaktowe i treści w `src/config/site.ts`.
