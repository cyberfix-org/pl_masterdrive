import { POLE, sekretCaptcha, sprawdzCaptcha } from './captcha';
import { getCar } from './cars';
import { INFO_OFERTA } from './config';
import { notifyWorker, query } from './db';
import { clean, email, intOrNull, looksLikeBot } from './http';
import type { NetlifyApi, Zgloszenie } from './netlify';
import { confirm, recentRequests, recentSubscriptions, subscribe, unsubscribe } from './subscriptions';

/**
 * Zgłoszenia z formularzy strony (Netlify Forms) -> tabele strony w bazie scrapera. To samo, co wcześniej
 * robiły endpointy /api/* strony na serwerze: sprawdzenie pól, limity, zapis prośby o ofertę i budzenie
 * workera ofert, zapis na powiadomienia z e-mailem potwierdzającym, potwierdzenie i wypisanie.
 */

/** Formularze w kolejności przetwarzania (zapis przed potwierdzeniem). */
export const FORMULARZE = ['oferta', 'powiadomienia', 'potwierdzenie', 'wypisanie'] as const;
type Nazwa = (typeof FORMULARZE)[number];

/** Formularze z kodem z e-maila – nieszkodliwe, więc bierzemy je także z folderu spamu Netlify. */
const TAKZE_SPAM: ReadonlySet<string> = new Set(['potwierdzenie', 'wypisanie']);

export interface Wynik {
  przyjete: boolean;
  opis: string;
}

const pominiete = (opis: string): Wynik => ({ przyjete: false, opis });
const przyjete = (opis: string): Wynik => ({ przyjete: true, opis });

/** Pola zgłoszenia jako tekst (Netlify dokłada ip, user_agent i referrer). */
export function pola(z: Zgloszenie): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(z.data || {})) if (v != null && typeof v !== 'object') out[k] = String(v);
  return out;
}

const zaznaczone = (v: string | undefined) => v === 'on' || v === 'true';

/**
 * CAPTCHA formularzy, które wysyłają e-maile (oferta, powiadomienia). Zwraca powód odrzucenia albo null.
 * Bez ALTCHA_SECRET CAPTCHA jest wyłączona (strona wtedy nie pokazuje widżetu).
 */
async function captcha(d: Record<string, string>, z: Zgloszenie, otrzymane: number): Promise<string | null> {
  const sekret = sekretCaptcha();
  if (!sekret) return null;
  const w = await sprawdzCaptcha(d[POLE], sekret, otrzymane);
  if (!w.ok) return w.powod;
  // ta sama zagadka w innym zgłoszeniu = ponowne użycie; to samo zgłoszenie ponawiane po błędzie przechodzi
  const r = await query<{ zgloszenie: string }>(
    `insert into web.captcha_uzyte (id, zgloszenie) values ($1, $2)
     on conflict (id) do update set id = excluded.id returning zgloszenie`,
    [w.id, z.id],
  );
  return r[0]?.zgloszenie === z.id ? null : 'captcha użyta ponownie';
}

export async function przetworz(formularz: string, z: Zgloszenie): Promise<Wynik> {
  const d = pola(z);
  const otrzymane = Date.parse(z.created_at) || Date.now();
  const ip = clean(d.ip, 64);
  const ua = clean(d.user_agent, 300);

  switch (formularz as Nazwa) {
    case 'oferta': {
      if (looksLikeBot(d, otrzymane)) return pominiete('bot');
      const id = Number(d.lot);
      const adres = email(d.email);
      if (!Number.isSafeInteger(id) || id <= 0) return pominiete('brak numeru auta');
      if (!adres) return pominiete('zły e-mail');
      const zlaCaptcha = await captcha(d, z, otrzymane);
      if (zlaCaptcha) return pominiete(zlaCaptcha);
      const car = await getCar(id);
      if (!car) return pominiete(`nie ma auta ${id}`);
      if ((await recentRequests(adres)) >= 6) return pominiete('limit próśb o ofertę na dobę');
      await query(
        `insert into web.offer_requests (source, enroll_ids, email, name, phone, message, consent_text, ip, user_agent)
         values ('lot', $1, $2, $3, $4, $5, $6, $7, $8)`,
        [[id], adres, clean(d.imie, 120), clean(d.telefon, 40), clean(d.wiadomosc, 1000), INFO_OFERTA, ip, ua],
      );
      await notifyWorker();
      let dopisek = '';
      if (zaznaczone(d.powiadomienia) && car.brand && (await recentSubscriptions(adres)) < 10) {
        await subscribe({ email: adres, marka: car.brand, model: car.model || null, rocznikOd: null, rocznikDo: null, cenaDo: null, ip, userAgent: ua });
        dopisek = ' + powiadomienia';
      }
      return przyjete(`oferta dla auta ${id}${dopisek}`);
    }

    case 'powiadomienia': {
      if (looksLikeBot(d, otrzymane)) return pominiete('bot');
      const adres = email(d.email);
      const marka = clean(d.marka, 60);
      if (!adres) return pominiete('zły e-mail');
      if (!marka) return pominiete('brak marki');
      if (!zaznaczone(d.zgoda)) return pominiete('brak zgody');
      const od = intOrNull(d.od, 1950, 2100);
      const doRoku = intOrNull(d.do, 1950, 2100);
      if (od && doRoku && od > doRoku) return pominiete('rocznik od > do');
      const zlaCaptcha = await captcha(d, z, otrzymane);
      if (zlaCaptcha) return pominiete(zlaCaptcha);
      if ((await recentSubscriptions(adres)) >= 10) return pominiete('limit zapisów na dobę');
      await subscribe({
        email: adres,
        marka,
        model: clean(d.model, 60),
        rocznikOd: od,
        rocznikDo: doRoku,
        cenaDo: intOrNull(d.cena, 1000, 100_000_000),
        ip,
        userAgent: ua,
      });
      return przyjete(`powiadomienia: ${marka}`);
    }

    case 'potwierdzenie': {
      const wynik = await confirm((d.t || '').trim());
      return wynik === 'brak' ? pominiete('nieznany kod') : przyjete(wynik === 'ok' ? 'potwierdzone' : 'już potwierdzone');
    }

    case 'wypisanie': {
      const ile = await unsubscribe((d.t || '').trim(), zaznaczone(d.wszystkie));
      return ile ? przyjete(`wypisano (${ile})`) : pominiete('nieznany kod albo już wypisane');
    }

    default:
      return pominiete(`nieznany formularz ${formularz}`);
  }
}

export interface Podsumowanie {
  przyjete: number;
  pominiete: number;
  bledy: number;
}

/**
 * Jeden przebieg: każde nowe zgłoszenie przenosimy do bazy, zapisujemy, że jest przeniesione, i usuwamy
 * je z Netlify (dane osobowe nie zostają u dostawcy dłużej niż trzeba). Zgłoszenie, którego nie udało
 * się przenieść (np. brak bazy albo SMTP), zostaje na Netlify do następnego przebiegu.
 */
export async function synchronizuj(api: NetlifyApi, log: (tekst: string) => void = console.log): Promise<Podsumowanie> {
  const wynik: Podsumowanie = { przyjete: 0, pominiete: 0, bledy: 0 };
  const formularze = await api.formularze();
  // zagadka jest ważna 2 godziny – starsze wpisy nie są już potrzebne do blokady ponownego użycia
  if (sekretCaptcha()) await query(`delete from web.captcha_uzyte where uzyta < now() - interval '3 days'`);
  for (const nazwa of FORMULARZE) {
    for (const f of formularze.filter((x) => x.name === nazwa)) {
      const lista = await api.zgloszenia(f.id);
      if (TAKZE_SPAM.has(nazwa)) lista.push(...(await api.zgloszenia(f.id, true)));
      lista.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      for (const z of lista) {
        const juz = await query(`select 1 from web.netlify_zgloszenia where id = $1`, [z.id]);
        if (!juz.length) {
          try {
            const w = await przetworz(nazwa, z);
            await query(`insert into web.netlify_zgloszenia (id, formularz, wynik) values ($1, $2, $3) on conflict (id) do nothing`, [z.id, nazwa, w.opis]);
            w.przyjete ? wynik.przyjete++ : wynik.pominiete++;
            log(`[zgłoszenia] ${nazwa} ${z.id}: ${w.przyjete ? '' : 'pominięte – '}${w.opis}`);
          } catch (e) {
            wynik.bledy++;
            log(`[zgłoszenia] ${nazwa} ${z.id}: błąd, spróbuję ponownie – ${(e as Error).message}`);
            continue;
          }
        }
        await api.usun(z.id).catch((e) => log(`[zgłoszenia] nie usunięto ${z.id} z Netlify: ${(e as Error).message}`));
      }
    }
  }
  return wynik;
}
