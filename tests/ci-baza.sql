-- Minimalne tabele scrapera (pl_autorola_scraper/db.py) do próbnego builda strony w CI – bez aut.
create table if not exists auctions (
    id           bigint primary key,
    title        text,
    category     text,
    followed     boolean not null default false,
    ends_at      timestamptz,
    added_at     timestamptz not null default now(),
    refreshed_at timestamptz
);
create table if not exists cars (
    enroll_id     bigint primary key,
    auction_id    bigint not null references auctions(id),
    title         text,
    make          text,
    model         text,
    vin           text,
    ends_at       timestamptz,
    sold          boolean not null default false,
    gone          boolean not null default false,
    bid           jsonb,
    bid_pln       integer,
    folder        text,
    info          jsonb,
    raw           jsonb,
    listed        jsonb,
    first_seen_at timestamptz not null default now(),
    updated_at    timestamptz not null default now()
);
create table if not exists runs (
    id          bigserial primary key,
    started_at  timestamptz not null default now(),
    finished_at timestamptz,
    ok          boolean,
    summary     jsonb,
    log         text
);
