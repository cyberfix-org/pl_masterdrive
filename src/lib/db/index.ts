import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import * as schema from './schema';

const url = process.env.DATABASE_URL || 'file:./data/masterdrive.db';
const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;

/**
 * Pojedynczy współdzielony klient libSQL.
 * Działa zarówno z lokalnym plikiem SQLite (`file:`), jak i z Turso (`libsql:`).
 */
const client = createClient({ url, authToken });

export const db = drizzle(client, { schema });
export { schema };
