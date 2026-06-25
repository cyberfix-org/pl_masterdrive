# Panel CMS – instrukcja

Panel administracyjny dostępny jest pod adresem **`/admin`** i służy do zarządzania
ofertą samochodów. Dostęp chroniony jest logowaniem dwuetapowym (hasło + kod TOTP).

## 1. Pierwsze uruchomienie

Gdy w bazie nie ma jeszcze żadnego konta, wejście na `/admin` przekieruje na ekran
**„Utwórz konto administratora”**:

1. Podaj e-mail i hasło (min. 8 znaków).
2. Zostaniesz przeniesiony do konfiguracji **Google Authenticator**:
   - zeskanuj kod QR aplikacją (Google Authenticator, Authy, 1Password, Microsoft Authenticator…),
   - wpisz wygenerowany 6-cyfrowy kod, aby aktywować 2FA.
3. Gotowe – jesteś zalogowany.

> Alternatywnie konto można utworzyć z linii poleceń:
> ```bash
> npm run admin:create -- admin@firma.pl twojeHaslo123
> ```
> 2FA skonfigurujesz wtedy przy pierwszym logowaniu w panelu.

## 2. Logowanie

1. `/admin/login` → e-mail + hasło.
2. Ekran weryfikacji → 6-cyfrowy kod z aplikacji.
3. Po poprawnej weryfikacji trafiasz do pulpitu.

Sesja jest ważna 8 godzin. Wylogowanie: przycisk w panelu bocznym.

## 3. Pulpit

Pokazuje statystyki (liczba aut, opublikowane, sprzedane) oraz ostatnio dodane pojazdy.

## 4. Zarządzanie samochodami

**Lista (`/admin/cars`):**
- wyszukiwanie po marce/modelu/kolorze,
- statusy: `opublikowane`, `szkic`, `sprzedane`, `★ wyróżnione`,
- zaznaczanie wielu pozycji i **masowe usuwanie**,
- paginacja.

**Dodawanie / edycja:**
- **Podstawowe dane:** marka, model, rok, cena, waluta.
- **Dane techniczne:** przebieg, moc (KM), silnik, paliwo, skrzynia, nadwozie, napęd, kolor, VIN.
- **Opis i media:**
  - opis (tekst),
  - **zdjęcia** – adresy URL, jeden na linię (pierwsze = miniatura),
  - **wyposażenie** – jeden element na linię.
- **Status:** opublikowane / wyróżnione / sprzedane.

### Zdjęcia

Możesz podać zewnętrzne adresy URL **lub** wgrać pliki do katalogu
`public/uploads/` i podać ścieżkę `/uploads/nazwa.jpg`. W wariancie Docker katalog
uploadów jest montowany jako trwały wolumen (patrz `docs/DEPLOYMENT.md`).

## 5. Import z CSV / Excela

Sekcja **Import CSV** (`/admin/import`) pozwala dodać wiele aut naraz – z pliku lub
przez wklejenie danych. Szczegóły formatu: [`docs/CSV_IMPORT.md`](CSV_IMPORT.md).

## 6. Konto i bezpieczeństwo (`/admin/account`)

- **Zmiana hasła** (wymaga podania aktualnego).
- **Rekonfiguracja 2FA** – np. po zmianie telefonu: wygeneruj nowy kod QR i potwierdź kodem.

## 7. Role i wiele kont

Każde konto ma pełne uprawnienia administratora. Kolejne konta dodasz skryptem
`npm run admin:create` lub bezpośrednio w bazie. (Rozbudowa o role/uprawnienia jest
możliwa – tabela `admins` w `src/lib/db/schema.ts`.)

## Najczęstsze problemy

| Problem | Rozwiązanie |
| --- | --- |
| „Nieprawidłowy kod” przy 2FA | Sprawdź synchronizację czasu w telefonie (TOTP zależy od zegara). Tolerancja ±30 s. |
| Zapomniane hasło | `npm run admin:create -- <email> <noweHaslo>` nadpisze hasło istniejącego konta. |
| Utrata dostępu do 2FA | Tymczasowo wyłącz w bazie: `UPDATE admins SET totp_enabled=0, totp_secret=NULL WHERE email='...'`, zaloguj się i skonfiguruj ponownie. |
| 403 przy zapisie | Wbudowana ochrona CSRF – używaj formularzy panelu (nie zewnętrznych narzędzi bez nagłówka Origin). |
