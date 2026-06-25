# Wdrożenie

MasterDrive obsługuje dwa scenariusze wdrożenia: **Docker Compose (Dokploy / VPS)**
oraz **Netlify**. Adapter Astro wybierany jest zmienną `DEPLOY_TARGET` (`node` lub `netlify`).

---

## 🐳 Docker Compose / Dokploy (zalecane)

To podejście uruchamia pełny serwer SSR z lokalną bazą **SQLite** na trwałym wolumenie –
CMS, import CSV i upload zdjęć działają bez żadnych usług zewnętrznych.

### Lokalnie / na VPS

```bash
cp .env.example .env
#   ustaw min.: AUTH_SECRET (np. `openssl rand -base64 48`), PUBLIC_SITE_URL
docker compose up -d --build
```

Aplikacja wystartuje na porcie **4321** (zmienisz przez `APP_PORT` w `.env`).
Przy starcie kontener automatycznie inicjalizuje strukturę bazy (`docker-entrypoint.sh`).

### Trwałe dane

`docker-compose.yml` definiuje dwa wolumeny:

| Wolumen | Ścieżka w kontenerze | Zawartość |
| --- | --- | --- |
| `masterdrive_data` | `/app/data` | Plik bazy SQLite (`masterdrive.db`). |
| `masterdrive_uploads` | `/app/dist/client/uploads` | Zdjęcia wgrane w panelu. |

> **Kopia zapasowa:** wystarczy zarchiwizować wolumen `masterdrive_data`
> (lub skopiować plik `masterdrive.db`).

### Wdrożenie w Dokploy

1. W Dokploy utwórz aplikację typu **Docker Compose** i wskaż to repozytorium.
2. Ustaw zmienne środowiskowe (Environment):
   - `AUTH_SECRET` – długi, losowy ciąg (wymagane),
   - `PUBLIC_SITE_URL` – publiczny adres (np. `https://salon.twojadomena.pl`),
   - opcjonalnie: `PUBLIC_SITE_NAME`, `PUBLIC_HERO_ANIMATION`, `PUBLIC_SECTION_TRANSITION`, `PUBLIC_ACCENT_COLOR`.
3. Dokploy zbuduje obraz z `Dockerfile` i uruchomi `docker-compose.yml`.
4. Skonfiguruj domenę i HTTPS (Dokploy + Traefik robi to automatycznie). Kieruj ruch na port **4321**.
5. Wejdź na `/admin`, utwórz konto administratora i skonfiguruj 2FA.

> **Healthcheck** jest wbudowany – Dokploy/Traefik rozpozna gotowość kontenera.

### Aktualizacja

```bash
git pull
docker compose up -d --build
```

Dane (baza, zdjęcia) pozostają nienaruszone dzięki wolumenom.

---

## ☁️ Netlify

Netlify uruchamia aplikację jako **funkcję SSR**. Ponieważ platforma **nie zapewnia
trwałego dysku**, lokalny plik SQLite nie byłby zachowywany między wdrożeniami – dlatego
na Netlify używamy zdalnej bazy **Turso (libSQL)**.

### 1. Utwórz bazę Turso (darmowy plan wystarczy)

```bash
# https://turso.tech
turso db create masterdrive
turso db show masterdrive --url          # -> libsql://masterdrive-xxx.turso.io
turso db tokens create masterdrive       # -> token
```

Zainicjalizuj strukturę bazy zdalnej (lokalnie, wskazując na Turso):

```bash
DATABASE_URL="libsql://masterdrive-xxx.turso.io" \
DATABASE_AUTH_TOKEN="<token>" \
npm run db:init
```

### 2. Połącz repozytorium z Netlify

Plik [`netlify.toml`](../netlify.toml) ustawia już `DEPLOY_TARGET=netlify`,
`NODE_VERSION=22` i komendę builda.

### 3. Ustaw zmienne środowiskowe (Site settings → Environment variables)

| Zmienna | Wartość |
| --- | --- |
| `AUTH_SECRET` | losowy, długi sekret |
| `DATABASE_URL` | `libsql://masterdrive-xxx.turso.io` |
| `DATABASE_AUTH_TOKEN` | token z Turso |
| `PUBLIC_SITE_URL` | adres witryny na Netlify / własna domena |
| (opcjonalnie) | `PUBLIC_SITE_NAME`, `PUBLIC_HERO_ANIMATION`, `PUBLIC_SECTION_TRANSITION`, `PUBLIC_ACCENT_COLOR` |

### 4. Deploy

Netlify zbuduje projekt i opublikuje funkcję SSR. Po wdrożeniu wejdź na `/admin`,
aby utworzyć konto administratora.

> **Uwaga – upload zdjęć na Netlify:** zapis plików na dysku funkcji jest efemeryczny.
> Na Netlify używaj **zewnętrznych adresów URL** zdjęć (np. Cloudinary, S3, imgix)
> w polu „Zdjęcia”. Pełny upload plików działa w wariancie Docker.

---

## Porównanie

| | Docker / Dokploy | Netlify |
| --- | --- | --- |
| Baza danych | SQLite (wolumen) | Turso (libSQL) |
| Upload plików zdjęć | ✅ trwały wolumen | ⚠️ użyj zewnętrznych URL |
| Konfiguracja | `.env` + compose | zmienne w panelu Netlify |
| Skalowanie | pionowe (VPS) | serverless (automatyczne) |
| Najlepsze do | pełnej kontroli, własny VPS | szybkiego startu bez serwera |

---

## Zmienne wymagane w produkcji

- **`AUTH_SECRET`** – bez tego logowanie nie zadziała (sesje JWT). Wygeneruj:
  `openssl rand -base64 48`.
- **`PUBLIC_SITE_URL`** – poprawne meta tagi, OG i przekierowania.
- **`DATABASE_URL`** (+ `DATABASE_AUTH_TOKEN` dla Turso).

## Diagnostyka

| Objaw | Przyczyna / rozwiązanie |
| --- | --- |
| 500 na każdej stronie, log: „AUTH_SECRET nie jest ustawiony” | Ustaw `AUTH_SECRET` w środowisku. |
| Brak aut po deployu na Netlify | Zainicjalizuj bazę Turso (`npm run db:init` z `DATABASE_URL` Turso). |
| Zdjęcia znikają po redeployu (Netlify) | Użyj zewnętrznych URL zamiast uploadu plików. |
| Zmiana motywu nie działa | `PUBLIC_*` czytane są w runtime – zrestartuj kontener / re-deploy po zmianie zmiennej. |
