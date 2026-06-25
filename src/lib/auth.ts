import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { generateSecret, generateURI, verifySync } from 'otplib';
import qrcode from 'qrcode';
import { db } from './db';
import { admins, type Admin } from './db/schema';
import { eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';

const SESSION_COOKIE = 'md_session';
const PENDING_COOKIE = 'md_pending'; // krok pośredni: hasło OK, czekamy na kod TOTP
const SESSION_TTL = 60 * 60 * 8; // 8h

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('AUTH_SECRET nie jest ustawiony (min. 16 znaków). Uzupełnij plik .env.');
  }
  return new TextEncoder().encode(secret);
}

// --------------------------------------------------------------------------
// Hasła (scrypt – bez natywnych zależności)
// --------------------------------------------------------------------------
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  const derived = scryptSync(password, salt, expected.length);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

// --------------------------------------------------------------------------
// Sesje JWT (podpisane ciasteczko)
// --------------------------------------------------------------------------
export interface SessionPayload {
  sub: string; // admin id
  email: string;
  pending?: boolean; // true => zalogowane hasłem, oczekuje na TOTP
}

export async function createToken(payload: SessionPayload, ttl = SESSION_TTL): Promise<string> {
  return new SignJWT({ email: payload.email, pending: payload.pending ?? false })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(getSecret());
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return {
      sub: String(payload.sub),
      email: String(payload.email),
      pending: Boolean(payload.pending),
    };
  } catch {
    return null;
  }
}

export const cookieNames = { session: SESSION_COOKIE, pending: PENDING_COOKIE };

export function sessionCookieOptions(maxAge = SESSION_TTL) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

// --------------------------------------------------------------------------
// TOTP / Google Authenticator (otplib v13 – API funkcyjne)
// --------------------------------------------------------------------------

// Tolerancja ±1 krok (30 s) na rozjazd zegara między serwerem a telefonem.
const TOTP_TOLERANCE_SECONDS = 30;

export function generateTotpSecret(): string {
  return generateSecret();
}

export function totpUri(email: string, secret: string): string {
  const issuer = process.env.TOTP_ISSUER || 'MasterDrive CMS';
  return generateURI({ strategy: 'totp', issuer, label: email, secret });
}

export async function totpQrDataUrl(email: string, secret: string): Promise<string> {
  return qrcode.toDataURL(totpUri(email, secret));
}

export function verifyTotp(token: string, secret: string): boolean {
  try {
    const result = verifySync({
      token: token.replace(/\s+/g, ''),
      secret,
      epochTolerance: TOTP_TOLERANCE_SECONDS,
    });
    return result.valid === true;
  } catch {
    return false;
  }
}

// --------------------------------------------------------------------------
// Operacje na koncie administratora
// --------------------------------------------------------------------------
export async function getAdminByEmail(email: string): Promise<Admin | null> {
  const rows = await db.select().from(admins).where(eq(admins.email, email.toLowerCase())).limit(1);
  return rows.length ? rows[0] : null;
}

export async function getAdminById(id: string): Promise<Admin | null> {
  const rows = await db.select().from(admins).where(eq(admins.id, id)).limit(1);
  return rows.length ? rows[0] : null;
}

export async function createAdmin(email: string, password: string, name?: string): Promise<Admin> {
  const id = nanoid();
  const record = {
    id,
    email: email.toLowerCase(),
    passwordHash: hashPassword(password),
    name: name ?? null,
    totpSecret: null,
    totpEnabled: false,
    createdAt: new Date(),
  };
  await db.insert(admins).values(record);
  return record as Admin;
}

export async function setAdminPassword(id: string, password: string): Promise<void> {
  await db.update(admins).set({ passwordHash: hashPassword(password) }).where(eq(admins.id, id));
}

export async function enableTotp(id: string, secret: string): Promise<void> {
  await db.update(admins).set({ totpSecret: secret, totpEnabled: true }).where(eq(admins.id, id));
}

export async function disableTotp(id: string): Promise<void> {
  await db.update(admins).set({ totpSecret: null, totpEnabled: false }).where(eq(admins.id, id));
}

export async function countAdmins(): Promise<number> {
  const rows = await db.select({ c: admins.id }).from(admins);
  return rows.length;
}
