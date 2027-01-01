-- Tabele strony (schemat "web") w bazie aukcji scrapera. Strona zakłada je sama przy starcie.
-- Tabele scrapera (public.cars, public.auctions) strona tylko czyta.
--
--   subscriptions     powiadomienia o modelu (newsletter): e-mail + marka/model/roczniki/budżet,
--                     z podwójnym potwierdzeniem (pending -> active) i wypisaniem (unsubscribed)
--   subscription_sent które auta poszły już do danej subskrypcji (żeby nie wysyłać ich drugi raz)
--   netlify_zgloszenia zgłoszenia z formularzy Netlify już przeniesione do tabel strony
--   offer_requests    prośby o ofertę PDF: ze strony auta (source = 'lot') i paczki dla
--                     subskrybentów (source = 'subskrypcja'); obsługuje je worker
--                     umowa/oferty_ze_strony.py w repo scrapera (generuj_oferte.py + wyslij_oferte.py)
--
-- Po każdej nowej prośbie i potwierdzeniu strona robi NOTIFY masterdrive_oferty, worker
-- czeka na to LISTEN-em i od razu robi ofertę.

create table if not exists web.subscriptions (
    id               bigserial primary key,
    email            text not null,
    make             text not null,
    model            text,
    year_from        integer,
    year_to          integer,
    max_price_pln    integer,
    status           text not null default 'pending'
                     check (status in ('pending', 'active', 'unsubscribed')),
    token            text not null unique,
    consent_text     text not null,
    ip               text,
    user_agent       text,
    created_at       timestamptz not null default now(),
    confirm_sent_at  timestamptz,
    confirmed_at     timestamptz,
    unsubscribed_at  timestamptz,
    last_sent_at     timestamptz
);
create unique index if not exists subscriptions_one_per_model
    on web.subscriptions (lower(email), lower(make), lower(coalesce(model, '')))
    where status <> 'unsubscribed';

create table if not exists web.subscription_sent (
    subscription_id bigint not null references web.subscriptions(id) on delete cascade,
    enroll_id       bigint not null,
    sent_at         timestamptz not null default now(),
    primary key (subscription_id, enroll_id)
);

create table if not exists web.offer_requests (
    id               bigserial primary key,
    source           text not null default 'lot' check (source in ('lot', 'subskrypcja')),
    enroll_ids       bigint[] not null,
    email            text not null,
    name             text,
    phone            text,
    message          text,
    subscription_id  bigint references web.subscriptions(id) on delete set null,
    status           text not null default 'new'
                     check (status in ('new', 'working', 'sent', 'failed')),
    attempts         integer not null default 0,
    result           text,
    pdf              text,
    consent_text     text,
    ip               text,
    user_agent       text,
    created_at       timestamptz not null default now(),
    updated_at       timestamptz not null default now(),
    sent_at          timestamptz
);
create index if not exists offer_requests_new on web.offer_requests (id) where status in ('new', 'working');
create index if not exists offer_requests_email on web.offer_requests (lower(email), created_at);

-- Zgłoszenia z Netlify Forms już przeniesione do tabel powyżej (serwis scripts/serwis.ts). Po
-- przeniesieniu serwis usuwa zgłoszenie z Netlify; ta tabela pilnuje, żeby nie przenieść go dwa razy,
-- gdy usunięcie się nie uda.
create table if not exists web.netlify_zgloszenia (
    id            text primary key,
    formularz     text not null,
    wynik         text,
    przeniesione  timestamptz not null default now()
);

-- Zagadki CAPTCHA już użyte w zgłoszeniach (src/lib/captcha.ts): każdej można użyć raz. Zgłoszenie
-- ponawiane po błędzie (to samo id) przechodzi; wpisy starsze niż kilka dni serwis usuwa.
create table if not exists web.captcha_uzyte (
    id          text primary key,
    zgloszenie  text not null,
    uzyta       timestamptz not null default now()
);

-- Marka bez wariantów zapisu (VW = Volkswagen itd.) – ta sama w filtrach strony i w workerze.
create or replace function web.brand(make text) returns text
language sql immutable as $$
    select case lower(trim(make))
        when 'vw' then 'Volkswagen'
        when 'volkswagen' then 'Volkswagen'
        when 'mercedes' then 'Mercedes-Benz'
        when 'mercedes benz' then 'Mercedes-Benz'
        when 'mercedes-benz' then 'Mercedes-Benz'
        when 'skoda' then 'Škoda'
        when 'škoda' then 'Škoda'
        when 'citroen' then 'Citroën'
        when 'citroën' then 'Citroën'
        -- „AUDI” -> „Audi”; skróty do 3 liter („BMW”, „MG”, „DS”) zostają
        else case when trim(make) = upper(trim(make)) and length(trim(make)) > 3
                  then initcap(trim(make)) else nullif(trim(make), '') end
    end
$$;

-- Auta scrapera w postaci do strony: wyciągnięte pola, cena w zł i czy aukcja trwa (live).
-- Cena jak w generuj_oferte.py: „Kup teraz” = next_bid, bez ofert = cena wywoławcza (next_bid),
-- w innym wypadku aktualna najwyższa oferta.
drop view if exists web.cars;
create view web.cars as
select x.*,
       case when x.buy_now then x.next_bid_pln
            when x.has_bids then x.bid_pln
            else x.next_bid_pln end as price_pln,
       case when x.buy_now then 'kup-teraz'
            when x.has_bids then 'oferta'
            else 'start' end as price_kind
from (
    select
        c.enroll_id as id,
        c.auction_id,
        a.title as auction_title,
        web.brand(c.make) as brand,
        c.make,
        c.model,
        nullif(c.info->>'trim', '') as trim,
        coalesce(nullif(c.title, ''), concat_ws(' ', c.make, c.model)) as title,
        case when c.info->>'first_registration' ~ '^\d{4}'
             then left(c.info->>'first_registration', 4)::int end as year,
        c.info->>'first_registration' as first_registration,
        case when jsonb_typeof(c.info->'mileage_km') = 'number' then (c.info->>'mileage_km')::numeric::int end as mileage_km,
        nullif(c.info->>'fuel', '') as fuel,
        nullif(c.info->>'transmission', '') as transmission,
        case when jsonb_typeof(c.info->'power_kw') = 'number' then (c.info->>'power_kw')::numeric::int end as power_kw,
        case when jsonb_typeof(c.info->'engine_cc') = 'number' then (c.info->>'engine_cc')::numeric::int end as engine_cc,
        nullif(c.info->>'country', '') as country,
        nullif(c.info->>'location', '') as location,
        nullif(c.info->>'category', '') as category,
        nullif(c.info->>'color', '') as color,
        c.ends_at,
        c.sold,
        c.gone,
        c.first_seen_at,
        c.updated_at,
        coalesce((c.raw #>> '{enrollmentDTO,bids,0,bidType}') = 'BIN', false) as buy_now,
        coalesce(jsonb_typeof(c.info->'current_bid') = 'number'
                 and (c.info->>'current_bid')::numeric > 0, false) as has_bids,
        c.bid_pln,
        case when jsonb_typeof(c.info->'reserve_met') = 'boolean' then (c.info->>'reserve_met')::boolean end as reserve_met,
        nullif(regexp_replace(coalesce((regexp_match(c.info->>'next_bid',
               '([0-9][0-9 .' || chr(160) || chr(8239) || ']*)\s*PLN'))[1], ''), '[^0-9]', '', 'g'), '')::int
            as next_bid_pln,
        case when jsonb_typeof(c.info->'photos') = 'array' then jsonb_array_length(c.info->'photos') else 0 end
            as photo_count,
        case when jsonb_typeof(c.info->'photos') = 'array' then c.info->'photos'->>0 end as cover,
        case when jsonb_typeof(c.info->'photos') = 'array' then c.info->'photos'->>1 end as cover2,
        c.folder,
        (c.folder is not null and not c.sold and not c.gone and c.ends_at > now()) as live
    from public.cars c
    left join public.auctions a on a.id = c.auction_id
    where c.raw is not null and c.info is not null
) x;
