# Publikacja masterdrive.eu na Netlify – instrukcja

## Jak to działa (w skrócie)

Netlify nie ma dostępu do Twojej bazy aukcji ani do zdjęć – są na komputerze ze scraperem (teraz ten Mac).
Dlatego **stronę buduje ten komputer**, a na Netlify trafiają gotowe pliki (HTML, zdjęcia, dane):

1. **Publikacja** – serwis w Dockerze (albo ręcznie `npm run publikuj`) czyta aukcje z bazy, robi
   pomniejszone zdjęcia, buduje stronę i wysyła ją na Netlify. Domyślnie o 8:00, gdy scraper skończy
   codzienny przebieg (częstotliwość ustawiasz – patrz [Koszty](#koszty-i-plan-netlify)).
2. **Formularze** (oferta PDF, powiadomienia, potwierdzenie, wypisanie) przyjmuje **Netlify Forms**.
   Serwis co minutę pobiera nowe zgłoszenia przez API Netlify, zapisuje je w bazie (`web.offer_requests`,
   `web.subscriptions`), wysyła e-mail z linkiem potwierdzającym i usuwa zgłoszenie z Netlify.
3. **Oferty PDF** robi jak dotąd worker scrapera `umowa/oferty_ze_strony.py` (profil `oferty` w Dockerze
   scrapera).

Komputer z bazą musi więc być włączony – tak jak teraz dla scrapera. Gdy jest wyłączony, strona działa
dalej (z danymi z ostatniej publikacji), a zgłoszenia czekają na Netlify i zostaną przeniesione po włączeniu.

## Koszty i plan Netlify

Nowe konta Netlify rozliczają się w **kredytach** (stan z grudnia 2026 – sprawdź na
[netlify.com/pricing](https://www.netlify.com/pricing/)):

| | Free (0 zł) | Personal (9 USD/mies.) |
|---|---|---|
| kredyty na miesiąc | 300 (twardy limit) | 1000 |
| publikacja produkcyjna | 15 kredytów | 15 kredytów |
| transfer (odwiedzający pobierają stronę i zdjęcia) | 20 kredytów / GB | 20 kredytów / GB |
| zgłoszenia formularzy | bez limitu, za darmo | bez limitu, za darmo |

Gdy w darmowym planie skończą się kredyty, Netlify **wstrzymuje stronę do końca miesiąca**. Dlatego serwis
ma plan publikacji i bezpiecznik:

| Ustawienie w `.env` | Free (domyślnie) | Personal |
|---|---|---|
| `PUBLIKACJA_O` | `08:00` | `08:00` |
| `PUBLIKACJA_CO_DNI` | `3` – co 3 dni | `1` – codziennie |
| `PUBLIKACJA_LIMIT_MIESIAC` | `12` | `35` |
| koszt publikacji | ok. 150 kredytów | ok. 450 kredytów |
| zostaje na transfer | ok. 150 kredytów ≈ 7 GB | ok. 550 kredytów ≈ 27 GB |

Aukcje trwają zwykle 7–9 dni, więc przy publikacji co 3 dni nowe auto pojawia się na stronie najpóźniej po
3 dniach. Aukcje, które skończą się między publikacjami, znikają z listy same (liczy to przeglądarka).
Ceny na stronie są z chwili ostatniej publikacji – tak jak w ogłoszeniach na autoplac.

Każda publikacja to 15 kredytów, także ręczna i automatyczna po zmianie kodu. Zużycie sprawdzisz w
app.netlify.com → Twój zespół → **Usage & billing**. Gdy strona zacznie mieć dużo odwiedzin, przejdź na plan
Personal i ustaw `PUBLIKACJA_CO_DNI=1`.

---

## Krok 1. Konto i projekt na Netlify

1. Załóż konto na [app.netlify.com/signup](https://app.netlify.com/signup) (wystarczy e-mail albo konto GitHub).
   **Nie podłączaj repozytorium** („Import from Git”) – Netlify nie zbuduje tej strony, bo nie ma dostępu
   do bazy. Zabezpieczenie w `netlify.toml` i tak zatrzyma taki build.
2. Na komputerze z bazą, w katalogu strony:

   ```bash
   cd ~/repos/cyberfix/pl_masterdrive
   npm install
   npx netlify login                                # otworzy przeglądarkę – zaloguj się i zatwierdź
   npx netlify sites:create --name masterdrive --disable-linking
   ```

   Jeśli nazwa `masterdrive` jest zajęta, podaj inną (np. `masterdrive-eu`). To tylko adres roboczy
   `https://NAZWA.netlify.app` – docelowo strona będzie pod masterdrive.eu. Polecenie wypisze
   **Project ID** – zapisz go. Znajdziesz go też później w app.netlify.com → projekt →
   **Project configuration → General → Project details**.
3. **Włącz formularze** (zrób to przed pierwszą publikacją): app.netlify.com → projekt → **Forms** →
   **Enable form detection**. Bez tego Netlify nie przyjmie żadnego zgłoszenia.
4. **Token dla serwisu**: app.netlify.com → avatar w rogu → **User settings → Applications → Personal access
   tokens → New access token**. Nazwa np. „masterdrive serwis”, ważność: najdłuższa dostępna (zapisz w
   kalendarzu, kiedy wygasa – wtedy wygenerujesz nowy). Skopiuj token: jest pokazywany tylko raz.

## Krok 2. Plik `.env` strony

Obecny `pl_masterdrive/.env` jest ze **starej wersji strony** (CMS na SQLite/Turso) i nie pasuje do nowej.
Zachowaj go na wszelki wypadek pod inną nazwą i zrób nowy ze wzoru:

```bash
cd ~/repos/cyberfix/pl_masterdrive
mv .env .env.stara-wersja
cp .env.example .env
open -e .env
```

Uzupełnij:

| Pole | Co wpisać |
|---|---|
| `NETLIFY_AUTH_TOKEN` | token z kroku 1.4 |
| `NETLIFY_SITE_ID` | Project ID z kroku 1.2 |
| `DATABASE_URL` | `postgres://autorola:HASLO@db:5432/autorola` – HASLO to `POSTGRES_PASSWORD` z `.env` scrapera (znaki specjalne w haśle zakoduj, np. `@` → `%40`) |
| `PHOTOS_DIR` | `/Users/TWOJ_UZYTKOWNIK/repos/cyberfix/pl_autorola_scraper/output` (pełna ścieżka) |
| `SMTP_*` | te same co w `.env` scrapera – Hostinger Email: `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=587` (na Hetznerze 465 i 25 są zablokowane) |
| `ALTCHA_SECRET` | losowy sekret CAPTCHA formularzy: `openssl rand -base64 36` (wpisz wynik, nie pokazuj go nikomu) |
| `GOOGLE_SITE_VERIFICATION` | opcjonalnie – tylko przy weryfikacji Search Console tagiem HTML (krok 6) |
| `FIRMA_PODMIOT` | pełna nazwa firmy do polityki prywatności |
| `PUBLIKACJA_*` | zostaw domyślne (plan Free) albo ustaw wg tabeli wyżej |

Plik `.env` nie trafia do gita.

## Krok 3. Pierwsza publikacja (ręcznie, żeby zobaczyć, że działa)

Upewnij się, że baza scrapera działa (`docker compose up -d` w `pl_autorola_scraper`), i uruchom:

```bash
cd ~/repos/cyberfix/pl_masterdrive
docker compose build
docker compose run --rm serwis node .serwis/serwis.js publikuj
```

- **Pierwszy raz trwa dłużej** (kilkanaście minut przeliczania zdjęć + wysyłka ok. 1 GB – przy 217 autach
  było to ok. 17 tys. plików). Pomniejszone zdjęcia
  zostają w wolumenie Dockera, a Netlify przyjmuje tylko pliki, których jeszcze nie ma – kolejne publikacje
  trwają kilka minut.
- Na końcu zobaczysz `[publikacja] gotowe … https://NAZWA.netlify.app`. Otwórz ten adres i sprawdź listę
  aukcji, stronę auta, galerię.
- W app.netlify.com → projekt → **Forms** powinny pojawić się 4 formularze: `oferta`, `powiadomienia`,
  `potwierdzenie`, `wypisanie`. Jeśli ich nie ma – włącz form detection (krok 1.3) i opublikuj jeszcze raz.

Bez Dockera też się da (`npm run publikuj`), ale wtedy `DATABASE_URL` musi wskazywać bazę pod
`127.0.0.1:5433` zamiast `db:5432` – patrz [README](README.md#uruchomienie-lokalne).

## Krok 4. Serwis w Dockerze (publikacja według planu + formularze)

```bash
cd ~/repos/cyberfix/pl_masterdrive
docker compose up -d --build
docker compose logs -f serwis        # Ctrl+C kończy podgląd, serwis działa dalej
```

W logu zobaczysz plan, np. `zgłoszenia co 60 s; publikacja o 08:00 (Europe/Warsaw), co 3 dni, najwyżej
12 w miesiącu`. Serwis uruchamia się sam po restarcie komputera (gdy działa Docker Desktop).

Uruchom też workera ofert w repo scrapera (jeśli jeszcze nie działa):

```bash
cd ~/repos/cyberfix/pl_autorola_scraper
docker compose --profile oferty up -d
```

**Test formularzy** na `https://NAZWA.netlify.app`:

1. Zapisz się na powiadomienia swoim adresem → w ciągu ok. minuty przyjdzie e-mail z linkiem → kliknij
   „Potwierdzam zapis”.
2. Na stronie dowolnego auta poproś o ofertę PDF → po kilku minutach przyjdzie PDF (i kopia do Ciebie).
3. W logu serwisu zobaczysz `[zgłoszenia] powiadomienia …`, `[zgłoszenia] oferta dla auta …`.

## Krok 5. Domena masterdrive.eu

1. app.netlify.com → projekt → **Domain management → Add a domain** → wpisz `masterdrive.eu` → potwierdź.
   Netlify doda też `www.masterdrive.eu`.
2. U rejestratora domeny (tam, gdzie kupiłeś masterdrive.eu) zostaw obecne serwery DNS i ustaw rekordy:

   | Typ | Nazwa | Wartość |
   |---|---|---|
   | `A` | `@` (sama domena) | `75.2.60.5` |
   | `CNAME` | `www` | `NAZWA.netlify.app` |

   Jeśli rejestrator ma rekord `ALIAS`/`ANAME` (albo „CNAME flattening”), możesz zamiast `A` ustawić
   `ALIAS @ → apex-loadbalancer.netlify.com`. Usuń stare rekordy `A`/`AAAA`/`CNAME` dla `@` i `www`, jeśli
   wskazują gdzie indziej. **Nie ruszaj rekordów poczty** (Hostinger Email): `MX` → `mx1`/`mx2.hostinger.com`,
   `TXT` SPF dla `@`, `CNAME` `hostingermail-a`/`-b`/`-c._domainkey` (DKIM) i `TXT` `_dmarc`. Z tego samego powodu
   nie przenoś DNS-u do Netlify („Netlify DNS”), chyba że przepiszesz tam też rekordy poczty.
3. Zmiana DNS działa po kilku minutach do 48 godzin. Netlify sam wystawi certyfikat HTTPS (Let's Encrypt)
   i będzie go odnawiać – sprawdzisz to w **Domain management → HTTPS**. Ruch z `http://` i z `www`
   przekieruje na `https://masterdrive.eu`.
4. W `.env` zostaw `SITE_URL=https://masterdrive.eu` (linki w e-mailach, mapa strony). Jeśli testujesz pod
   `NAZWA.netlify.app` przed podpięciem domeny, linki w e-mailach i tak prowadzą na masterdrive.eu.

## Krok 6. Google Search Console (po podpięciu domeny)

1. [search.google.com/search-console](https://search.google.com/search-console) → **Dodaj usługę** →
   **Domena** → wpisz `masterdrive.eu`.
2. Google pokaże rekord `TXT` (`google-site-verification=…`). Dodaj go u rejestratora/w DNS Hostingera:
   typ `TXT`, nazwa `@`, wartość skopiowana z Google. Rekordów poczty nie ruszaj (krok 5). Po kilku minutach
   kliknij **Zweryfikuj**. Weryfikacja domeny obejmuje `https://`, `www` i wszystkie podstrony.
   Zamiast DNS możesz wybrać usługę **Prefiks adresu URL** i metodę **Tag HTML**: wpisz wartość `content`
   z tagu do `GOOGLE_SITE_VERIFICATION` w `.env`, przebuduj serwis (`docker compose up -d --build`)
   i opublikuj stronę – tag pojawi się w `<head>` każdej strony.
3. **Mapy witryn** → dodaj `https://masterdrive.eu/sitemap.xml` (jest też podana w `robots.txt`).
4. Po kilku dniach sprawdzaj **Strony** (indeksowanie) i **Podstawowe wskaźniki internetowe** (Core Web
   Vitals). Strony z `noindex` (potwierdzenie/wypisanie z powiadomień, „Dziękujemy”, 404) celowo nie są
   indeksowane – Search Console pokaże je jako „Wykluczone przez tag noindex” i to jest w porządku.

Przed podpięciem domeny nie zgłaszaj adresu `NAZWA.netlify.app`. Linki `canonical`, mapa strony i `llms.txt`
biorą adres z `SITE_URL` – po przełączeniu DNS ustaw `SITE_URL=https://masterdrive.eu` i opublikuj stronę,
a Google przeniesie ewentualny indeks adresu testowego na domenę.

## Na co dzień

| Co | Jak |
|---|---|
| publikacja według planu | sama (serwis), po zakończeniu przebiegu scrapera |
| opublikuj teraz (np. po ręcznym dodaniu aukcji) | `docker compose exec serwis node .serwis/serwis.js publikuj` |
| zmiana planu | popraw `PUBLIKACJA_*` w `.env`, potem `docker compose up -d` |
| zmiana kodu strony | `git pull` i `docker compose up -d --build` – serwis sam opublikuje nową wersję |
| co robi serwis | `docker compose logs --tail 100 serwis` |
| historia publikacji | app.netlify.com → projekt → **Deploys** (każdą wcześniejszą wersję można przywrócić: „Publish deploy”) |
| zgłoszenia | baza: `web.offer_requests`, `web.subscriptions`, `web.netlify_zgloszenia` (co i kiedy przeniesiono) |

Zgłoszenia oznaczone przez Netlify jako spam (Forms → spam) serwis pomija – poza potwierdzeniami
i wypisaniami, które są zawsze bezpieczne. Zajrzyj tam czasem i oznacz dobre zgłoszenie jako „Verified” –
serwis przeniesie je przy następnym przebiegu.

## GitHub Actions (opcjonalnie)

Workflow **Wdrożenie strony** po każdym push na domyślną gałąź uruchamia testy, a potem na self-hosted
runnerze (`self-hosted`, `masterdrive` – ten sam co dla scrapera) robi `docker compose up -d --build serwis`.
Bez runnera rób to ręcznie (tabela wyżej). Ustawienia repozytorium (Settings → Secrets and variables →
Actions):

| Rodzaj | Nazwa | Wartość |
|---|---|---|
| sekret | `WEB_DATABASE_URL` | `postgres://autorola:HASLO@db:5432/autorola` (albo rola z `db/rola-www.sql`) |
| sekret | `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` | jak w `.env` |
| sekret | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | jak w `.env` |
| sekret | `ALTCHA_SECRET` | jak w `.env` (CAPTCHA formularzy) |
| zmienna | `PHOTOS_DIR` | katalog output scrapera na runnerze |
| zmienna | `PUBLIKACJA_O`, `PUBLIKACJA_CO_DNI`, `PUBLIKACJA_LIMIT_MIESIAC` | opcjonalnie (domyślnie 08:00 / 3 / 12) |
| zmienna | `SITE_URL`, `DB_NETWORK`, `FIRMA_PODMIOT`, `FIRMA_TELEFON`, `GOOGLE_SITE_VERIFICATION`, `RUNS_ON` | opcjonalnie |

Jeśli serwis działa już z ręcznego `docker compose up`, workflow go podmieni – ustawienia z GitHuba
zastąpią wtedy te z `.env`.

## Gdy coś nie działa

| Objaw | Przyczyna i rada |
|---|---|
| `DATABASE_URL wskazuje bazę starej wersji strony` | używasz starego `.env` – krok 2 |
| `SASL: … password must be a string` / `ECONNREFUSED` / `getaddrinfo ENOTFOUND db` | złe hasło albo adres bazy: w Dockerze `db:5432`, przy `npm run …` na komputerze `127.0.0.1:5433`; czy baza scrapera działa? |
| `nie publikuję, sprawdź scraper` | w bazie nie ma żadnej trwającej aukcji – serwis nie wyśle pustej strony; sprawdź scraper |
| `Ustaw NETLIFY_AUTH_TOKEN i NETLIFY_SITE_ID` / `HTTP 401` | brak albo wygasły token – krok 1.4 |
| formularz na stronie: „Nie udało się wysłać” | formularze nie są włączone – krok 1.3, potem publikacja |
| zgłoszenia nie trafiają do bazy | `docker compose logs serwis`; czy serwis działa? czy zgłoszenie nie jest w spamie? |
| formularz: „Nie udało się potwierdzić, że nie jesteś robotem” | funkcja `/api/captcha` nie działa: brak `ALTCHA_SECRET` w zmiennych Netlify (zapisuje je publikacja – sprawdź log serwisu) albo publikacja bez sekretu w `.env` |
| zgłoszenia odrzucane z powodem „captcha …” w logu serwisu | sekret w `.env` serwisu inny niż ten z ostatniej publikacji – po zmianie `ALTCHA_SECRET` przebuduj serwis i opublikuj stronę |
| nie przychodzi e-mail z potwierdzeniem | brak `SMTP_*` w `.env` – wtedy treść e-maila jest tylko w logu serwisu |
| „Site not available” na Netlify | skończyły się kredyty darmowego planu – Usage & billing; zmniejsz `PUBLIKACJA_CO_DNI`/limit albo przejdź na Personal |

Formularze nie działają przy `npm run dev` ani `npm run preview` – przyjmuje je dopiero Netlify.
