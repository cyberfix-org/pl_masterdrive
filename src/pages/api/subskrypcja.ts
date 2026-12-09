import type { APIRoute } from 'astro';
import { clean, clientIp, email, formReply, intOrNull, looksLikeBot, rateLimited, readForm } from '../../lib/http';
import { recentSubscriptions, subscribe } from '../../lib/subscriptions';

export const POST: APIRoute = async (ctx) => {
  const { data, wantsJson } = await readForm(ctx.request);
  const back = data.powrot?.startsWith('/') && !data.powrot.startsWith('//') ? data.powrot : '/#powiadomienia';
  const reply = (status: number, ok: boolean, message: string) => formReply(wantsJson, status, { ok, message }, back);

  const OK = 'Sprawdź skrzynkę – wysłaliśmy link, którym potwierdzisz powiadomienia. Bez potwierdzenia nic nie wyślemy.';
  if (looksLikeBot(data)) return reply(200, true, OK);

  const adres = email(data.email);
  const marka = clean(data.marka, 60);
  if (!adres) return reply(400, false, 'Podaj poprawny adres e-mail.');
  if (!marka) return reply(400, false, 'Wybierz markę.');
  if (data.zgoda !== 'on' && data.zgoda !== 'true') return reply(400, false, 'Zaznacz zgodę na powiadomienia e-mailem.');
  const od = intOrNull(data.od, 1950, 2100);
  const doRoku = intOrNull(data.do, 1950, 2100);
  if (od && doRoku && od > doRoku) return reply(400, false, 'Rocznik „od” jest późniejszy niż „do”.');

  const ip = clientIp(ctx);
  if (rateLimited(`sub:${ip}`, 8, 60 * 60_000) || (await recentSubscriptions(adres)) >= 10) {
    return reply(429, false, 'Za dużo zapisów w krótkim czasie. Spróbuj ponownie za godzinę.');
  }
  try {
    await subscribe({
      email: adres,
      marka,
      model: clean(data.model, 60),
      rocznikOd: od,
      rocznikDo: doRoku,
      cenaDo: intOrNull(data.cena, 1000, 100_000_000),
      ip,
      userAgent: clean(ctx.request.headers.get('user-agent') ?? undefined, 300),
    });
  } catch (e) {
    console.error('[subskrypcja]', (e as Error).message);
    return reply(502, false, 'Nie udało się zapisać ani wysłać e-maila. Spróbuj ponownie za chwilę.');
  }
  return reply(200, true, OK);
};
