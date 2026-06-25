/**
 * Tworzy konto administratora z linii poleceń.
 *
 * Użycie:
 *   tsx scripts/create-admin.ts                      (dane z .env: ADMIN_EMAIL/ADMIN_PASSWORD)
 *   tsx scripts/create-admin.ts admin@firma.pl haslo123
 *
 * 2FA (Google Authenticator) konfiguruje się przy pierwszym logowaniu w panelu.
 */
import { loadEnv } from './_env';
loadEnv();

import { createClient } from '@libsql/client';
import { randomBytes, scryptSync } from 'node:crypto';

function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

function genId(): string {
  return randomBytes(12).toString('base64url');
}

async function main() {
  const email = (process.argv[2] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.argv[3] || process.env.ADMIN_PASSWORD || '';

  if (!email || !password) {
    console.error('Podaj e-mail i hasło: tsx scripts/create-admin.ts <email> <haslo>');
    console.error('lub ustaw ADMIN_EMAIL i ADMIN_PASSWORD w pliku .env');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Hasło musi mieć co najmniej 8 znaków.');
    process.exit(1);
  }

  const url = process.env.DATABASE_URL || 'file:./data/masterdrive.db';
  const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;
  const client = createClient({ url, authToken });

  const existing = await client.execute({ sql: 'SELECT id FROM admins WHERE email = ?', args: [email] });
  if (existing.rows.length) {
    // aktualizacja hasła istniejącego konta
    await client.execute({ sql: 'UPDATE admins SET password_hash = ? WHERE email = ?', args: [hashPassword(password), email] });
    console.log(`✓ Zaktualizowano hasło dla istniejącego konta: ${email}`);
  } else {
    await client.execute({
      sql: 'INSERT INTO admins (id, email, password_hash, totp_enabled, created_at) VALUES (?, ?, ?, 0, unixepoch())',
      args: [genId(), email, hashPassword(password)],
    });
    console.log(`✓ Utworzono konto administratora: ${email}`);
    console.log('  Zaloguj się w /admin – przy pierwszym logowaniu skonfigurujesz Google Authenticator.');
  }

  client.close();
}

main().catch((err) => {
  console.error('✗ Błąd:', err);
  process.exit(1);
});
