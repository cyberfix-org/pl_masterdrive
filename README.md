# MasterDrive – strona masterdrive.eu

Strona z autami z europejskich aukcji (Autorola), zbudowana na bazie scrapera
[`pl_autoplac_scraper`](https://github.com/cyberfix-org/pl_autoplac_scraper): pokazuje trwające aukcje z jego
bazy PostgreSQL, przyjmuje prośby o ofertę PDF i zapisy na powiadomienia o modelach. Oferty robią te same
skrypty co ręcznie (`umowa/generuj_oferte.py` i `umowa/wyslij_oferte.py`), uruchamiane przez worker
`umowa/oferty_ze_strony.py` w repo scrapera.

- **Hero 3D (three.js) – Europa ze złotego pyłu**: kontury z Natural Earth w projekcji Eurostatu (LAEA).
  Mapa składa się od Warszawy na zewnątrz, a z regionów, w których trwają aukcje (prosto z bazy), lecą do
  Warszawy świetliste łuki z kometami – czerwone, gdy aukcja kończy się w ciągu doby. Kursor unosi kraj
  i pokazuje liczbę aut, najbliższy koniec i regiony; przewijanie zjeżdża kamerą nad Polskę. Gdy nic nie
  trwa – spokojniejsze łuki z ostatnich 30 dni. Słabszy sprzęt dostaje mniej pyłu; przy
  `prefers-reduced-motion` jest jedna nieruchoma klatka; bez WebGL – samo tło.
- **Aukcje**: lista z filtrami (marka, model, paliwo, rodzaj, kraj, rocznik, cena, przebieg, wyszukiwanie,
  sortowanie), odliczanie do końca, strona auta z galerią (do ~100 zdjęć, pełny ekran, klawiatura, gesty),
  danymi technicznymi, wyposażeniem i raportem uszkodzeń z aukcji.
- **Oferta PDF dla auta**: formularz na stronie auta → worker robi PDF i wysyła go e-mailem (kopia do Ciebie).
- **Powiadomienia o modelu (newsletter)**: marka, model, roczniki, budżet; podwójne potwierdzenie e-mailem,
  podgląd pasujących aut już w formularzu, paczka ofert najwyżej raz dziennie, wypisanie jednym kliknięciem
  (również nagłówkiem `List-Unsubscribe` w Gmailu/Outlooku).
- SEO (canonical, Open Graph, dane strukturalne `Car`/`AutoDealer`/`FAQPage`, `sitemap.xml`), CSP z
  hashami, ochrona formularzy (Origin, limity, pułapka na boty), bez cookies i zewnętrznych skryptów/czcionek.

## Jak to się łączy

```
pl_autoplac_scraper (codziennie, GitHub Actions)        pl_masterdrive (ta strona)
  pipeline.py daily ──► PostgreSQL: public.cars ◄──────── czyta aukcje (widok web.cars)
                         + output/<aukcja>/<auto>/photos ◄ zdjęcia (tylko odczyt, pomniejszane i cache)
                                      web.subscriptions ◄─ zapis na powiadomienia (+ e-mail potwierdzający)
                                      web.offer_requests ◄ prośba o ofertę PDF
  umowa/oferty_ze_strony.py ◄── NOTIFY masterdrive_oferty ── strona budzi workera
    generuj_oferte.py → PDF, wyslij_oferte.py → e-mail do klienta
```

Strona zakłada swoje tabele sama (schemat `web`, plik `db/schema.sql`), tabele scrapera tylko czyta.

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
cp .env.example .env      # uzupełnij: DATABASE_URL (lokalnie host 127.0.0.1, port 5433), PHOTOS_DIR
npm run dev               # http://localhost:4321  (Astro 7 uruchamia dev w tle: npx astro dev stop / logs)
npm run check && npm test # typy i testy
npm run build && npm start
```

Bez `SMTP_HOST` e-maile potwierdzające nie wychodzą – treść z linkiem jest w logu serwera.

## Docker i serwer

```bash
docker compose up -d --build                        # strona na http://127.0.0.1:4321
docker compose --profile publiczna up -d --build    # + Caddy: HTTPS dla masterdrive.eu na 80/443
```

- Strona dołącza do sieci Dockera bazy scrapera (`DB_NETWORK`, domyślnie `pl_autorola_scraper_default`),
  więc w `DATABASE_URL` hostem jest `db`.
- Zdjęcia: katalog `output` scrapera montowany tylko do odczytu (`PHOTOS_DIR`); pomniejszone kopie WebP
  w wolumenie `photo-cache`.
- **Zalecana osobna rola bazy** (strona tylko czyta auta, pisze wyłącznie w schemacie `web`):
  `db/rola-www.sql` – instrukcja w pliku.
- HTTPS: rekordy DNS `masterdrive.eu` i `www.masterdrive.eu` (A/AAAA) na IP serwera, otwarte porty 80 i 443;
  Caddy sam pobiera i odnawia certyfikaty, `www` przekierowuje na domenę główną.

## GitHub Actions

| Workflow | Kiedy | Co robi |
|---|---|---|
| **Testy** (`ci.yml`) | pull request, wywoływany przez wdrożenie | `astro check`, testy, build, obraz Dockera |
| **Wdrożenie strony** (`wdrozenie.yml`) | push (wdraża tylko domyślną gałąź), ręcznie | testy → na self-hosted runnerze `docker compose build` + `up --wait`, sprawdzenie `/api/zdrowie`, sprzątanie starych obrazów |

Runner: ten sam self-hosted runner co w repo scrapera (etykiety `self-hosted`, `masterdrive`; inne przez
zmienną `RUNS_ON`). Do zarejestrowania w tym repo albo raz na poziomie organizacji.

Ustawienia repozytorium (Settings → Secrets and variables → Actions):

| Rodzaj | Nazwa | Przykład / opis |
|---|---|---|
| sekret | `WEB_DATABASE_URL` | `postgres://masterdrive_web:haslo@db:5432/autorola` |
| sekret | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | te same co w repo scrapera |
| zmienna | `PHOTOS_DIR` | katalog output scrapera na runnerze, np. `DATA_DIR/output` |
| zmienna | `SITE_URL` | `https://masterdrive.eu` (domyślnie) |
| zmienna | `PUBLICZNA` | `true` na serwerze z domeną – uruchamia Caddy (HTTPS) |
| zmienna | `DB_NETWORK`, `WEB_PORT`, `FIRMA_PODMIOT`, `FIRMA_TELEFON`, `RUNS_ON` | opcjonalnie |

Kolejność na nowym serwerze: runner → w repo scrapera workflow **Docker – baza i oferty** (baza + worker
ofert) → tutaj **Wdrożenie strony** z `PUBLICZNA=true`.

## Struktura

```
src/pages/            index (hero, aukcje, jak to działa, powiadomienia, FAQ), aukcje/, newsletter/, api/, foto/
src/components/       Hero, CarCard, Gallery, Newsletter, Steps, Why, Faq, …
src/scripts/hero/     scena three.js: scene.ts (shadery, kamera, interakcje), geo.ts (mapa, projekcja),
                      europa.json (kontury – z scripts/mapa-europy.mjs)
src/scripts/          motion.ts (Lenis + GSAP), forms.ts, gallery.ts, countdown.ts
src/lib/              db.ts (pula, schemat), cars.ts (zapytania), mapa.ts (trasy aukcji na mapę),
                      subscriptions.ts, mail.ts, photos.ts
db/schema.sql         tabele i widok strony (schemat web)
db/rola-www.sql       osobna rola bazy dla strony
deploy/Caddyfile      HTTPS
```

Poprzednia wersja strony (CMS na SQLite) została zastąpiona – jest w historii gita.
