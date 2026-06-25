import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

/**
 * Pojazdy / ogłoszenia samochodowe.
 */
export const cars = sqliteTable(
  'cars',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    brand: text('brand').notNull(),
    model: text('model').notNull(),
    year: integer('year').notNull(),
    price: real('price').notNull(),
    currency: text('currency').notNull().default('PLN'),
    mileage: integer('mileage').notNull().default(0),
    fuel: text('fuel').notNull().default('benzyna'),
    transmission: text('transmission').notNull().default('automatyczna'),
    bodyType: text('body_type').notNull().default('coupe'),
    power: integer('power').notNull().default(0), // KM / HP
    engine: text('engine'), // np. "4.0 V8 Biturbo"
    color: text('color'),
    drivetrain: text('drivetrain'), // RWD / AWD / FWD
    vin: text('vin'),
    description: text('description'),
    // przechowywane jako JSON tablica URL-i
    images: text('images').notNull().default('[]'),
    // przechowywane jako JSON tablica stringów
    features: text('features').notNull().default('[]'),
    featured: integer('featured', { mode: 'boolean' }).notNull().default(false),
    sold: integer('sold', { mode: 'boolean' }).notNull().default(false),
    published: integer('published', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => ({
    brandIdx: index('cars_brand_idx').on(table.brand),
    priceIdx: index('cars_price_idx').on(table.price),
    yearIdx: index('cars_year_idx').on(table.year),
    publishedIdx: index('cars_published_idx').on(table.published),
  })
);

/**
 * Konta administratorów CMS (logowanie hasło + TOTP / Google Authenticator).
 */
export const admins = sqliteTable('admins', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  // sekret TOTP (base32). Null dopóki użytkownik nie skonfiguruje 2FA.
  totpSecret: text('totp_secret'),
  totpEnabled: integer('totp_enabled', { mode: 'boolean' }).notNull().default(false),
  name: text('name'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
});

export type Car = typeof cars.$inferSelect;
export type NewCar = typeof cars.$inferInsert;
export type Admin = typeof admins.$inferSelect;
export type NewAdmin = typeof admins.$inferInsert;
