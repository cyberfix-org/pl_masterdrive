import { randomBytes } from 'node:crypto';
import { db, notifyWorker, query } from './db';
import { ZGODA_POWIADOMIENIA } from './config';
import { ladnie, zl } from './format';
import { sendConfirmation } from './mail';

export interface NewSubscription {
  email: string;
  marka: string;
  model: string | null;
  rocznikOd: number | null;
  rocznikDo: number | null;
  cenaDo: number | null;
  ip: string;
  userAgent: string | null;
}

export function opis(s: { make: string; model: string | null; year_from: number | null; year_to: number | null; max_price_pln: number | null }): string {
  const lata =
    s.year_from && s.year_to ? `rocznik ${s.year_from}–${s.year_to}` : s.year_from ? `rocznik od ${s.year_from}` : s.year_to ? `rocznik do ${s.year_to}` : '';
  return [[ladnie(s.make), s.model ? ladnie(s.model) : 'wszystkie modele'].join(' '), lata, s.max_price_pln ? `do ${zl(s.max_price_pln)}` : '']
    .filter(Boolean)
    .join(', ');
}

/**
 * Zapis na powiadomienie. Zawsze ta sama odpowiedź dla użytkownika (nie zdradzamy, czy adres już
 * coś subskrybuje). Nowy albo niepotwierdzony zapis dostaje e-mail z linkiem potwierdzającym.
 */
export async function subscribe(s: NewSubscription): Promise<void> {
  const pool = await db();
  const client = await pool.connect();
  let doPotwierdzenia: { email: string; token: string; opis: string } | null = null;
  try {
    await client.query('begin');
    const { rows } = await client.query(
      `select * from web.subscriptions
       where lower(email) = lower($1) and lower(make) = lower(web.brand($2)) and lower(coalesce(model, '')) = lower(coalesce($3, ''))
         and status <> 'unsubscribed'
       for update`,
      [s.email, s.marka, s.model],
    );
    if (rows.length) {
      const r = rows[0];
      await client.query(
        `update web.subscriptions set year_from = $2, year_to = $3, max_price_pln = $4,
                confirm_sent_at = case when status = 'pending' and (confirm_sent_at is null or confirm_sent_at < now() - interval '5 minutes')
                                       then now() else confirm_sent_at end
         where id = $1`,
        [r.id, s.rocznikOd, s.rocznikDo, s.cenaDo],
      );
      const resend = r.status === 'pending' && (!r.confirm_sent_at || Date.now() - new Date(r.confirm_sent_at).getTime() > 5 * 60_000);
      if (resend) doPotwierdzenia = { email: r.email, token: r.token, opis: opis({ ...r, year_from: s.rocznikOd, year_to: s.rocznikDo, max_price_pln: s.cenaDo }) };
    } else {
      const token = randomBytes(24).toString('base64url');
      const { rows: ins } = await client.query(
        `insert into web.subscriptions (email, make, model, year_from, year_to, max_price_pln, token, consent_text, ip, user_agent, confirm_sent_at)
         values ($1, web.brand($2), $3, $4, $5, $6, $7, $8, $9, $10, now()) returning *`,
        [s.email, s.marka, s.model, s.rocznikOd, s.rocznikDo, s.cenaDo, token, ZGODA_POWIADOMIENIA, s.ip, s.userAgent],
      );
      doPotwierdzenia = { email: s.email, token, opis: opis(ins[0]) };
    }
    await client.query('commit');
  } catch (e) {
    await client.query('rollback').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  if (doPotwierdzenia) await sendConfirmation(doPotwierdzenia);
}

export async function byToken(token: string) {
  if (!/^[\w-]{20,64}$/.test(token)) return null;
  const rows = await query(`select * from web.subscriptions where token = $1`, [token]);
  return rows[0] ?? null;
}

export async function confirm(token: string): Promise<'ok' | 'juz' | 'brak'> {
  const s = await byToken(token);
  if (!s || s.status === 'unsubscribed') return 'brak';
  if (s.status === 'active') return 'juz';
  await query(`update web.subscriptions set status = 'active', confirmed_at = now() where id = $1 and status = 'pending'`, [s.id]);
  await notifyWorker();
  return 'ok';
}

export async function unsubscribe(token: string, wszystkie: boolean): Promise<number> {
  const s = await byToken(token);
  if (!s) return 0;
  const rows = await query(
    wszystkie
      ? `update web.subscriptions set status = 'unsubscribed', unsubscribed_at = now() where lower(email) = lower($1) and status <> 'unsubscribed' returning id`
      : `update web.subscriptions set status = 'unsubscribed', unsubscribed_at = now() where token = $1 and status <> 'unsubscribed' returning id`,
    [wszystkie ? s.email : token],
  );
  return rows.length;
}

export async function recentRequests(email: string): Promise<number> {
  const [r] = await query<{ n: string }>(
    `select count(*) as n from web.offer_requests where lower(email) = lower($1) and source = 'lot' and created_at > now() - interval '24 hours'`,
    [email],
  );
  return Number(r.n);
}

export async function recentSubscriptions(email: string): Promise<number> {
  const [r] = await query<{ n: string }>(
    `select count(*) as n from web.subscriptions where lower(email) = lower($1) and created_at > now() - interval '24 hours'`,
    [email],
  );
  return Number(r.n);
}
