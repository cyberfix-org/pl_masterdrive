import type { APIRoute } from 'astro';
import { getCar } from '../../lib/cars';
import { INFO_OFERTA } from '../../lib/config';
import { notifyWorker, query } from '../../lib/db';
import { clean, clientIp, email, formReply, looksLikeBot, rateLimited, readForm } from '../../lib/http';
import { recentRequests, recentSubscriptions, subscribe } from '../../lib/subscriptions';

/** Prośba o ofertę PDF dla auta. Ofertę robi i wysyła worker scrapera (generuj_oferte.py + wyslij_oferte.py). */
export const POST: APIRoute = async (ctx) => {
  const { data, wantsJson } = await readForm(ctx.request);
  const id = Number(data.lot);
  const back = (data.powrot?.startsWith('/') && !data.powrot.startsWith('//') ? data.powrot : '/aukcje') + '#oferta';
  const reply = (status: number, ok: boolean, message: string) => formReply(wantsJson, status, { ok, message }, back);

  const adres = email(data.email);
  const OK = `Przygotowujemy ofertę. PDF z pełną kalkulacją trafi na ${adres} w ciągu kilku minut.`;
  if (looksLikeBot(data)) return reply(200, true, OK);
  if (!Number.isSafeInteger(id) || id <= 0) return reply(400, false, 'Nie wiemy, którego auta dotyczy oferta.');
  if (!adres) return reply(400, false, 'Podaj poprawny adres e-mail.');

  const car = await getCar(id);
  if (!car) return reply(404, false, 'Nie ma takiego auta.');
  if (!car.live) return reply(410, false, 'Ta aukcja już się zakończyła. Zapisz się na powiadomienia o tym modelu.');

  const ip = clientIp(ctx);
  if (rateLimited(`oferta:${ip}`, 6, 60 * 60_000) || (await recentRequests(adres)) >= 6) {
    return reply(429, false, 'Za dużo próśb o ofertę w krótkim czasie. Spróbuj ponownie później albo napisz do nas.');
  }
  const ua = clean(ctx.request.headers.get('user-agent') ?? undefined, 300);
  try {
    await query(
      `insert into web.offer_requests (source, enroll_ids, email, name, phone, message, consent_text, ip, user_agent)
       values ('lot', $1, $2, $3, $4, $5, $6, $7, $8)`,
      [[id], adres, clean(data.imie, 120), clean(data.telefon, 40), clean(data.wiadomosc, 1000), INFO_OFERTA, ip, ua],
    );
  } catch (e) {
    console.error('[oferta]', (e as Error).message);
    return reply(502, false, 'Nie udało się przyjąć prośby. Spróbuj ponownie za chwilę.');
  }
  await notifyWorker();

  let dopisek = '';
  if ((data.powiadomienia === 'on' || data.powiadomienia === 'true') && car.brand && (await recentSubscriptions(adres)) < 10) {
    try {
      await subscribe({ email: adres, marka: car.brand, model: car.model || null, rocznikOd: null, rocznikDo: null, cenaDo: null, ip, userAgent: ua });
      dopisek = ` Wysłaliśmy też link do potwierdzenia powiadomień o ${car.name}.`;
    } catch (e) {
      console.error('[oferta] subskrypcja:', (e as Error).message);
    }
  }
  return reply(200, true, OK + dopisek);
};
