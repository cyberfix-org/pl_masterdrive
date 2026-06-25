# Import danych z CSV / Excela

MasterDrive umożliwia szybki import oferty z arkusza kalkulacyjnego.

## Jak wyeksportować z Excela

1. Przygotuj arkusz z nagłówkami w pierwszym wierszu.
2. **Plik → Zapisz jako → CSV UTF-8 (rozdzielany przecinkami) (*.csv)**.
3. Zaimportuj plik w panelu: **CMS → Import CSV** (`/admin/import`) lub z linii poleceń.

> Zalecane kodowanie: **UTF-8** (poprawne polskie znaki). Separator: przecinek.

## Rozpoznawane kolumny

Nagłówki rozpoznawane są automatycznie (wielkość liter bez znaczenia), w wersji
**polskiej i angielskiej**:

| Pole | Akceptowane nagłówki | Wymagane |
| --- | --- | --- |
| Marka | `marka`, `brand` | ✅ |
| Model | `model` | ✅ |
| Rok | `rok`, `rocznik`, `year` | ✅ |
| Cena | `cena`, `price` | ✅ |
| Waluta | `waluta`, `currency` | – (domyślnie PLN) |
| Przebieg | `przebieg`, `mileage` | – |
| Paliwo | `paliwo`, `fuel` | – |
| Skrzynia | `skrzynia`, `transmission` | – |
| Nadwozie | `nadwozie`, `body_type`, `bodytype` | – |
| Moc (KM) | `moc`, `power`, `km` | – |
| Silnik | `silnik`, `engine` | – |
| Kolor | `kolor`, `color` | – |
| Napęd | `naped`, `drivetrain` | – |
| VIN | `vin` | – |
| Opis | `opis`, `description` | – |
| Zdjęcia | `zdjecia`, `zdjęcia`, `images` | – |
| Wyposażenie | `wyposazenie`, `wyposażenie`, `features` | – |
| Wyróżnione | `wyrozniony`, `featured` | – |
| Sprzedane | `sprzedany`, `sold` | – |
| Opublikowane | `opublikowany`, `published` | – |

### Pola listowe (zdjęcia, wyposażenie)

Wiele wartości rozdziel znakiem **`|`** (pionowa kreska), średnikiem lub nową linią:

```
zdjecia                         wyposazenie
https://a.jpg|https://b.jpg     Pakiet Sport|Dach panoramiczny|Kamera 360
```

### Pola logiczne (tak/nie)

Akceptowane jako „prawda”: `1`, `true`, `tak`, `yes`, `y`, `t`. Wszystko inne = „fałsz”.

### Liczby

Spacje, separatory tysięcy i symbole walut są ignorowane – `350 000 zł` → `350000`,
`1.290.000` / `1,290,000` zostaną poprawnie zinterpretowane.

## Przykładowy plik

Gotowy przykład: [`public/sample-cars.csv`](../public/sample-cars.csv) (pobierzesz go też
z panelu importu).

```csv
marka,model,rok,cena,przebieg,paliwo,skrzynia,nadwozie,moc,silnik,kolor,naped,vin,opis,zdjecia,wyposazenie,wyrozniony,opublikowany
Porsche,911 Carrera,2022,650000,12000,benzyna,automatyczna,coupe,450,3.0 Boxer,Czerwony,RWD,WP0ZZZ,Stan idealny,https://a.jpg|https://b.jpg,Pakiet Sport Chrono|Dach panoramiczny,1,1
```

## Opcje importu

- **Publikuj importowane auta** – nowo dodane pojazdy będą od razu widoczne na stronie.
- **Aktualizuj istniejące po numerze VIN** – jeśli VIN już istnieje w bazie, rekord
  zostanie zaktualizowany zamiast utworzenia duplikatu (idealne do cyklicznej
  synchronizacji z arkuszem).

## Import z linii poleceń

```bash
npm run csv:import -- data/sample-cars.csv
# z aktualizacją po VIN:
npm run csv:import -- data/sample-cars.csv --update-vin
```

## Wynik importu

Po imporcie zobaczysz podsumowanie: liczbę dodanych, zaktualizowanych i pominiętych
wierszy oraz listę błędów (z numerami wierszy). Wiersze bez wymaganych pól
(marka, model, rok, cena) są pomijane z odpowiednim komunikatem.
