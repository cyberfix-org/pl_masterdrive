import pg from 'pg';
import schemaSql from '../../db/schema.sql?raw';

/**
 * Połączenie z bazą aukcji (PostgreSQL scrapera). DATABASE_URL w postaci adresu
 * (postgres://uzytkownik:haslo@host:5432/autorola) albo tak jak w scraperze, po libpq-owemu
 * (host=127.0.0.1 port=5433 dbname=autorola user=autorola password=…).
 */
export function connectionConfig(url: string): pg.PoolConfig {
  const text = url.trim();
  if (!text) throw new Error('Ustaw DATABASE_URL (połączenie z bazą aukcji)');
  if (/^(file|libsql):/i.test(text)) {
    throw new Error('DATABASE_URL wskazuje bazę starej wersji strony (SQLite/Turso) – podaj bazę scrapera, np. postgres://autorola:haslo@127.0.0.1:5433/autorola');
  }
  if (text.includes('://')) return { connectionString: text };
  const out: Record<string, string> = {};
  const re = /(\w+)\s*=\s*(?:'((?:\\.|[^'\\])*)'|(\S+))/g;
  for (const m of text.matchAll(re)) out[m[1]] = m[2] !== undefined ? m[2].replace(/\\(.)/g, '$1') : m[3];
  const cfg: pg.PoolConfig = {
    host: out.host || out.hostaddr,
    port: out.port ? Number(out.port) : undefined,
    database: out.dbname,
    user: out.user,
    password: out.password,
  };
  if (out.sslmode && !['disable', 'allow', 'prefer'].includes(out.sslmode)) {
    cfg.ssl = out.sslmode === 'require' ? { rejectUnauthorized: false } : true;
  }
  return cfg;
}

const SCHEMA_LOCK = 72_007_002; // pg advisory lock: zakładanie tabel strony przez jeden proces naraz

let pool: pg.Pool | undefined;
let ready: Promise<void> | undefined;

function getPool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({
      ...connectionConfig(process.env.DATABASE_URL || ''),
      max: Number(process.env.DB_POOL_MAX || 8),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
      application_name: 'masterdrive-www',
    });
    pool.on('error', (e) => console.error('[db] błąd bezczynnego połączenia:', e.message));
  }
  return pool;
}

async function ensureSchema(): Promise<void> {
  const client = await getPool().connect();
  try {
    await client.query('select pg_advisory_lock($1)', [SCHEMA_LOCK]);
    const { rowCount } = await client.query("select 1 from pg_namespace where nspname = 'web'");
    // Schemat może już założyć administrator (db/rola-www.sql) – wtedy rola strony nie musi mieć
    // prawa CREATE w bazie.
    if (!rowCount) await client.query('create schema web');
    await client.query(schemaSql);
  } finally {
    await client.query('select pg_advisory_unlock($1)', [SCHEMA_LOCK]).catch(() => {});
    client.release();
  }
}

/** Pula połączeń; przy pierwszym użyciu zakłada tabele strony. */
export async function db(): Promise<pg.Pool> {
  ready ??= ensureSchema().catch((e) => {
    ready = undefined;
    throw e;
  });
  await ready;
  return getPool();
}

export async function query<T extends pg.QueryResultRow = any>(text: string, params: unknown[] = []): Promise<T[]> {
  const p = await db();
  const { rows } = await p.query<T>(text, params);
  return rows;
}

/** Budzi workera ofert (umowa/oferty_ze_strony.py w repo scrapera). */
export async function notifyWorker(): Promise<void> {
  try {
    await (await db()).query("select pg_notify('masterdrive_oferty', '')");
  } catch (e) {
    console.error('[db] NOTIFY nie powiódł się – worker i tak sprawdzi kolejkę za chwilę:', (e as Error).message);
  }
}

/** Zamyka połączenia (koniec jednorazowych poleceń serwisu). */
export async function zamknijBaze(): Promise<void> {
  await pool?.end();
  pool = undefined;
  ready = undefined;
}
