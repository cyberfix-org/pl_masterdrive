/**
 * Tworzy strukturę bazy danych (idempotentnie).
 * Uruchamiane automatycznie przy starcie kontenera oraz ręcznie: `tsx scripts/init-db.ts`.
 */
import { createClient } from '@libsql/client';
import { loadEnv } from './_env';

loadEnv();

const url = process.env.DATABASE_URL || 'file:./data/masterdrive.db';
const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;

const client = createClient({ url, authToken });

const statements = [
  `CREATE TABLE IF NOT EXISTS cars (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    year INTEGER NOT NULL,
    price REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'PLN',
    mileage INTEGER NOT NULL DEFAULT 0,
    fuel TEXT NOT NULL DEFAULT 'benzyna',
    transmission TEXT NOT NULL DEFAULT 'automatyczna',
    body_type TEXT NOT NULL DEFAULT 'coupe',
    power INTEGER NOT NULL DEFAULT 0,
    engine TEXT,
    color TEXT,
    drivetrain TEXT,
    vin TEXT,
    description TEXT,
    images TEXT NOT NULL DEFAULT '[]',
    features TEXT NOT NULL DEFAULT '[]',
    featured INTEGER NOT NULL DEFAULT 0,
    sold INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
  )`,
  `CREATE INDEX IF NOT EXISTS cars_brand_idx ON cars (brand)`,
  `CREATE INDEX IF NOT EXISTS cars_price_idx ON cars (price)`,
  `CREATE INDEX IF NOT EXISTS cars_year_idx ON cars (year)`,
  `CREATE INDEX IF NOT EXISTS cars_published_idx ON cars (published)`,
  `CREATE TABLE IF NOT EXISTS admins (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    totp_secret TEXT,
    totp_enabled INTEGER NOT NULL DEFAULT 0,
    name TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )`,
];

async function main() {
  for (const sql of statements) {
    await client.execute(sql);
  }
  console.log('✓ Baza danych zainicjalizowana:', url);
  client.close();
}

main().catch((err) => {
  console.error('✗ Błąd inicjalizacji bazy:', err);
  process.exit(1);
});
