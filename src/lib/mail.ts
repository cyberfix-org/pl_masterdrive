import nodemailer, { type Transporter } from 'nodemailer';
import { firma, SITE_URL } from './config';

/**
 * E-maile strony (potwierdzenie zapisu na powiadomienia). Ten sam serwer co oferty:
 * SMTP_HOST, SMTP_PORT (465 = SSL, inny = STARTTLS), SMTP_USER, SMTP_PASSWORD, SMTP_FROM.
 * Bez SMTP_HOST (np. lokalnie) treść trafia tylko do logu.
 */
let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter !== undefined) return transporter;
  const host = process.env.SMTP_HOST?.trim();
  if (!host) return (transporter = null);
  const port = Number(process.env.SMTP_PORT || 465);
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || '' } : undefined,
  });
  return transporter;
}

const nadawca = () => process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim() || firma.email;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function layout(tytul: string, akapity: string[], przycisk: { tekst: string; url: string }, stopka: string): string {
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${esc(tytul)}</title></head>
<body style="margin:0;background:#0b0c0e;padding:32px 12px;font-family:Helvetica,Arial,sans-serif;color:#e9e5dd">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:560px;background:#121417;border:1px solid #23262b;border-radius:14px" cellspacing="0" cellpadding="0">
<tr><td style="padding:28px 32px 8px;font-size:12px;letter-spacing:.32em;text-transform:uppercase;color:#c9a96e">${esc(firma.marka)}</td></tr>
<tr><td style="padding:4px 32px 0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.2;color:#f3efe7">${esc(tytul)}</td></tr>
<tr><td style="padding:16px 32px 4px;font-size:15px;line-height:1.6;color:#c9c5bd">${akapity.map((a) => `<p style="margin:0 0 14px">${a}</p>`).join('')}</td></tr>
<tr><td style="padding:8px 32px 28px"><a href="${esc(przycisk.url)}" style="display:inline-block;background:#c9a96e;color:#0b0c0e;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;font-size:15px">${esc(przycisk.tekst)}</a></td></tr>
<tr><td style="padding:18px 32px 26px;border-top:1px solid #23262b;font-size:12px;line-height:1.6;color:#7d8087">${stopka}</td></tr>
</table></td></tr></table></body></html>`;
}

async function send(to: string, subject: string, text: string, html: string, headers: Record<string, string> = {}) {
  const t = getTransporter();
  if (!t) {
    console.info(`[mail] SMTP_HOST nie ustawiony – e-mail tylko w logu\nDo: ${to}\nTemat: ${subject}\n\n${text}\n`);
    return;
  }
  await t.sendMail({
    from: { name: firma.marka, address: nadawca() },
    to,
    replyTo: nadawca(),
    subject,
    text,
    html,
    headers,
  });
}

export interface Subskrypcja {
  email: string;
  token: string;
  opis: string; // np. „Ford Transit, rocznik od 2019, do 80 000 zł”
}

export async function sendConfirmation(s: Subskrypcja): Promise<void> {
  const url = `${SITE_URL}/newsletter/potwierdz?t=${encodeURIComponent(s.token)}`;
  const wypisz = `${SITE_URL}/newsletter/wypisz?t=${encodeURIComponent(s.token)}`;
  const text = [
    'Dzień dobry,',
    '',
    `ktoś (mamy nadzieję, że Ty) zapisał ten adres na powiadomienia MasterDrive o autach: ${s.opis}.`,
    'Potwierdź zapis, a gdy takie auto pojawi się na aukcji, wyślemy Ci ofertę PDF z pełną kalkulacją kosztów:',
    '',
    url,
    '',
    'Jeśli to nie Ty, zignoruj tę wiadomość – bez potwierdzenia nic więcej nie wyślemy.',
    '',
    `${firma.marka} · ${firma.adres} · NIP ${firma.nip} · ${firma.email}`,
  ].join('\n');
  const html = layout(
    'Potwierdź powiadomienia',
    [
      `Ktoś (mamy nadzieję, że Ty) zapisał ten adres na powiadomienia o autach: <strong style="color:#f3efe7">${esc(s.opis)}</strong>.`,
      'Gdy takie auto pojawi się na aukcji, wyślemy Ci ofertę PDF z pełną kalkulacją: cena, opłaty aukcyjne, transport, akcyza, prowizja i VAT.',
    ],
    { tekst: 'Potwierdzam zapis', url },
    `Jeśli to nie Ty, zignoruj tę wiadomość – bez potwierdzenia nic więcej nie wyślemy.<br>
     <a href="${esc(wypisz)}" style="color:#7d8087">Nie chcę tych wiadomości</a><br><br>
     ${esc(firma.marka)} · ${esc(firma.adres)} · NIP ${esc(firma.nip)}`,
  );
  await send(s.email, `Potwierdź powiadomienia: ${s.opis}`, text, html);
}
