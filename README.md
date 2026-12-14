# MasterDrive – strona masterdrive.eu

Strona z autami z europejskich aukcji (Autorola), zbudowana na bazie scrapera
[`pl_autoplac_scraper`](https://github.com/cyberfix-org/pl_autoplac_scraper). **Hosting: Netlify** – strona
jest statyczna: powstaje na komputerze z bazą i zdjęciami scrapera i trafia na Netlify jako gotowe pliki.
Formularze przyjmuje Netlify Forms, a serwis na tym samym komputerze przenosi zgłoszenia do bazy, skąd
oferty PDF robią te same skrypty co ręcznie (`umowa/generuj_oferte.py` i `umowa/wyslij_oferte.py`,
uruchamiane przez worker `umowa/oferty_ze_strony.py` w repo scrapera).

**Publikacja na Netlify krok po kroku: [NETLIFY.md](NETLIFY.md).**

- **Hero 3D (three.js) – Europa ze złotego pyłu**: kontury z Natural Earth w projekcji Eurostatu (LAEA).
  Mapa składa się od Warszawy na zewnątrz, a z regionów, w których trwają aukcje (z bazy w chwili
  publikacji), lecą do Warszawy świetliste łuki z kometami – czerwone, gdy aukcja kończy się w ciągu doby.
  Kursor unosi kraj i pokazuje liczbę aut, najbliższy koniec i regiony; przewijanie zjeżdża kamerą nad
  Polskę. Słabszy sprzęt dostaje mniej pyłu; przy `prefers-reduced-motion` jest jedna nieruchoma klatka;
  bez WebGL – samo tło.
- **Aukcje**: lista z filtrami (marka, model, paliwo, rodzaj, kraj, rocznik, cena, przebieg, wyszukiwanie,
  sortowanie) liczonymi w przeglądarce, stan w adresie (`/aukcje?marka=Ford&strona=2`), odliczanie do
  końca, strona auta z galerią (wszystkie zdjęcia, pełny ekran, klawiatura, gesty), danymi technicznymi,
  wyposażeniem i raportem uszkodzeń z aukcji. Aukcja, która skończy się między publikacjami, znika z listy,
  a formularz oferty chowa się sam.
- **Oferta PDF dla auta**: formularz na stronie auta → serwis zapisuje prośbę w bazie → worker robi PDF
  i wysyła go e-mailem (kopia do Ciebie).
- **Powiadomienia o modelu (newsletter)**: marka, model, roczniki, budżet; podwójne potwierdzenie e-mailem,
  podgląd pasujących aut już w formularzu, paczka ofert najwyżej raz dziennie, wypisanie jednym kliknięciem
  (również nagłówkiem `List-Unsubscribe` w Gmailu/Outlooku – funkcja Netlify `/api/wypisz`).
- SEO (canonical, Open Graph, dane strukturalne `Car`/`AutoDealer`/`FAQPage`, `sitemap.xml`), CSP z
  hashami, ochrona formularzy (pułapka na boty, filtr spamu Netlify, limity na adres e-mail), bez cookies
  i zewnętrznych skryptów/czcionek.

## Jak to się łączy

```
komputer z bazą (teraz ten Mac)                                   Netlify (masterdrive.eu)
  pl_autoplac_scraper: pipeline.py daily ─► PostgreSQL ◄──┐
                       output/…/photos ─────────────────┐ │
  pl_masterdrive: serwis (Docker)                       │ │
    o PUBLIKACJA_O: astro build ◄── zdjęcia, aukcje ────┘ │
                    netlify deploy ─────────────────────────────►  strona statyczna + /foto + /dane/*.json
    co minutę: zgłoszenia ◄──────────── Netlify API ◄──────────────  Netlify Forms (oferta, powiadomienia,
               → web.offer_requests / web.subscriptions ─┘            potwierdzenie, wypisanie)
               + e-mail z linkiem potwierdzającym                   funkcja /api/wypisz (List-Unsubscribe)
  umowa/oferty_ze_strony.py ◄── NOTIFY masterdrive_oferty
    generuj_oferte.py → PDF, wyslij_oferte.py → e-mail do klienta
```

Strona zakłada swoje tabele sama (schemat `web`, plik `db/schema.sql`), tabele scrapera tylko czyta.
Zgłoszenie przeniesione do bazy serwis od razu usuwa z Netlify.

## Mapa w hero

- Kontury: `src/scripts/hero/europa.json` (~125 KB, ~43 KB po kompresji), generowany przez `npm run mapa`
  ze zbioru Natural Earth 1:50m (domena publiczna, paczka `world-atlas`). Biblioteki geograficzne są tylko
  w devDependencies – przeglądarka dostaje sam plik z konturami i three.js.
- Skąd łuki: lokalizacja auta z Autoroli (np. `DK, Østjylland`). Regiony Danii, Austrii i Niemiec mają
  współrzędne w `src/lib/mapa.ts` (`REGIONY_ZRODLO`); region spoza listy startuje ze stolicy kraju.
  Nowy region = jedna linijka w tej tabeli.

## Uruchomienie lokalne

Wymagania: Node.js ≥ 22.23 (zalecany 24), działająca baza scrapera (`docker compose up -d` w `pl_autorola_scraper`).

```bash
npm install
cp .env.example .env      # uzupełnij: DATABASE_URL (tu host 127.0.0.1, port 5433), PHOTOS_DIR, NETLIFY_*
npm run dev               # http://localhost:4321  (Astro 7 uruchamia dev w tle: npx astro dev stop / logs)
npm run check && npm test # typy i testy
npm run build             # strona do dist/ (z bazy i zdjęć; pierwszy raz kilkanaście minut – zdjęcia)
npm run publikuj          # build + wysyłka na Netlify (produkcja)
npm run zgloszenia        # jednorazowo: zgłoszenia z formularzy Netlify -> baza
```

Lokalnie formularze nie działają (przyjmuje je dopiero Netlify). Bez `SMTP_HOST` e-maile potwierdzające nie
wychodzą – treść z linkiem jest w logu serwisu.

## Serwis w Dockerze

```bash
docker compose up -d --build        # serwis: publikacja według planu + zgłoszenia co minutę
docker compose logs -f serwis
docker compose exec serwis node .serwis/serwis.js publikuj    # opublikuj teraz
```

- Serwis dołącza do sieci Dockera bazy scrapera (`DB_NETWORK`, domyślnie `pl_autorola_scraper_default`),
  więc w `DATABASE_URL` hostem jest `db`. Zdjęcia: katalog `output` scrapera tylko do odczytu
  (`PHOTOS_DIR`); pomniejszone kopie i historia publikacji w wolumenie `cache`.
- Plan publikacji: `PUBLIKACJA_O` (godziny), `PUBLIKACJA_CO_DNI`, `PUBLIKACJA_LIMIT_MIESIAC`. Publikacja
  z planu czeka, aż skończy się trwający przebieg scrapera; nie publikuje, gdy w bazie nie ma żadnej
  trwającej aukcji (`PUBLIKACJA_MIN_AUT`). Obraz zbudowany z nowego kodu (`WERSJA`) publikuje od razu.
- **Zalecana osobna rola bazy** (serwis tylko czyta auta, pisze wyłącznie w schemacie `web`):
  `db/rola-www.sql` – instrukcja w pliku.

## GitHub Actions

| Workflow | Kiedy | Co robi |
|---|---|---|
| **Testy** (`ci.yml`) | pull request, wywoływany przez wdrożenie | `astro check`, testy, build na pustej bazie, obraz Dockera |
| **Wdrożenie strony** (`wdrozenie.yml`) | push (wdraża tylko domyślną gałąź), ręcznie | testy → na self-hosted runnerze `docker compose up -d --build serwis`; serwis z nowym kodem sam publikuje stronę |

Runner: ten sam self-hosted runner co w repo scrapera (etykiety `self-hosted`, `masterdrive`; inne przez
zmienną `RUNS_ON`). Sekrety i zmienne: [NETLIFY.md](NETLIFY.md#github-actions-opcjonalnie).

## Struktura

```
src/pages/            index (hero, aukcje, jak to działa, powiadomienia, FAQ), aukcje/, newsletter/,
                      foto/[id]/[w]/[file].ts (pomniejszone zdjęcia), dane/*.json.ts (dane dla formularzy)
src/components/       Hero, CarCard, Gallery, Newsletter, Steps, Why, Faq, …
src/scripts/hero/     scena three.js: scene.ts (shadery, kamera, interakcje), geo.ts (mapa, projekcja),
                      europa.json (kontury – z scripts/mapa-europy.mjs)
src/scripts/          aukcje.ts (filtry listy), forms.ts (formularze), token.ts (potwierdzenie/wypisanie),
                      motion.ts (Lenis + GSAP), gallery.ts, countdown.ts
src/lib/              db.ts (pula, schemat), cars.ts (zapytania), filtry.ts (filtry w przeglądarce),
                      zgloszenia.ts + netlify.ts (formularze Netlify -> baza), subscriptions.ts, mail.ts,
                      photos.ts + foto.ts (zdjęcia), mapa.ts (trasy aukcji na mapę)
scripts/serwis.ts     serwis: publikacja według planu i zgłoszenia (npm run publikuj / zgloszenia)
netlify/functions/    wypisz.mts – jednoklikowe wypisanie (List-Unsubscribe-Post)
netlify.toml          katalog strony, nagłówki bezpieczeństwa i cache
db/schema.sql         tabele i widok strony (schemat web)
db/rola-www.sql       osobna rola bazy dla strony
```

Poprzednie wersje strony (CMS na SQLite, potem serwer Node z Caddy) są w historii gita.
