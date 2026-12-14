-- Osobna rola bazy dla strony (zalecane): czyta auta scrapera, a pisze tylko w swoim schemacie web.
-- Serwis strony przetwarza dane z formularzy z internetu – nawet przy błędzie nie zmieni aukcji ani ogłoszeń.
--
-- Uruchom raz, jako właściciel bazy (użytkownik autorola), z wybranym hasłem:
--   docker compose exec -T db psql -U autorola -d autorola -v haslo='WYMYSL-HASLO' < db/rola-www.sql
-- (polecenie z katalogu pl_autorola_scraper; plik podaj ze ścieżką do repo strony)
-- Potem w .env strony: DATABASE_URL=postgres://masterdrive_web:WYMYSL-HASLO@db:5432/autorola
-- (przy npm run publikuj na tym komputerze: @127.0.0.1:5433 zamiast @db:5432)

create role masterdrive_web login password :'haslo';
grant connect on database autorola to masterdrive_web;
grant usage on schema public to masterdrive_web;
-- runs: serwis sprawdza, czy scraper skończył przebieg, zanim opublikuje stronę
grant select on public.cars, public.auctions, public.runs to masterdrive_web;

create schema if not exists web;
alter schema web owner to masterdrive_web;

-- obiekty założone wcześniej (gdy strona działała już na koncie autorola) przechodzą na rolę strony
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'web' loop
    execute format('alter table web.%I owner to masterdrive_web', r.tablename);
  end loop;
  for r in select viewname from pg_views where schemaname = 'web' loop
    execute format('alter view web.%I owner to masterdrive_web', r.viewname);
  end loop;
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'web' loop
    execute format('alter function %s owner to masterdrive_web', r.f);
  end loop;
end $$;

-- worker ofert (umowa/oferty_ze_strony.py, konto autorola) czyta i zmienia tabele strony
grant usage on schema web to autorola;
grant select, insert, update, delete on all tables in schema web to autorola;
grant usage, select on all sequences in schema web to autorola;
alter default privileges for role masterdrive_web in schema web grant select, insert, update, delete on tables to autorola;
alter default privileges for role masterdrive_web in schema web grant usage, select on sequences to autorola;
