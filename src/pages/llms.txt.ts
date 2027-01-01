import type { APIRoute } from 'astro';
import { allLive } from '../lib/cars';
import { firma, SITE_URL } from '../lib/config';
import { pytania } from '../lib/faq';
import { forma } from '../lib/format';
import { kroki } from '../lib/kroki';

/**
 * /llms.txt (https://llmstxt.org) – opis strony dla asystentów AI: czym jest MasterDrive, jak działa,
 * najważniejsze strony, pytania i aktualne aukcje według marek. Powstaje przy publikacji z tych
 * samych danych co strona.
 */
export const GET: APIRoute = async () => {
  const auta = await allLive();
  const policz = (klucz: (a: (typeof auta)[number]) => string) => {
    const m = new Map<string, number>();
    for (const a of auta) if (klucz(a)) m.set(klucz(a), (m.get(klucz(a)) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pl'));
  };
  const marki = policz((a) => a.brand);
  const kraje = policz((a) => a.country);
  const url = (sciezka: string) => `${SITE_URL}${sciezka}`;

  const tekst = [
    `# ${firma.marka}`,
    '',
    `> ${firma.marka} (${SITE_URL.replace(/^https?:\/\//, '')}) pomaga kupić samochód z europejskich aukcji B2B, na których firmy leasingowe i floty sprzedają auta po zakończeniu umów. Licytujemy w imieniu klienta do ustalonej ceny maksymalnej, organizujemy transport do Polski i dokumenty. Przed licytacją klient dostaje ofertę PDF z pełną kalkulacją kosztów.`,
    '',
    `Na stronie jest teraz ${auta.length} ${forma(auta.length, 'auto', 'auta', 'aut')} na trwających aukcjach${kraje.length ? ` w ${kraje.length} ${forma(kraje.length, 'kraju', 'krajach', 'krajach')} (${kraje.map(([k, n]) => `${k}: ${n}`).join(', ')})` : ''}. Ceny na stronie to aktualne oferty z aukcji w chwili ostatniej aktualizacji, bez opłat aukcyjnych, transportu, akcyzy i prowizji – te pozycje są w ofercie PDF dla wybranego auta. Strona jest po polsku.`,
    '',
    '## Jak to działa',
    '',
    ...kroki.map((k, i) => `${i + 1}. **${k.title}** – ${k.text}`),
    '',
    '## Strony',
    '',
    `- [Aukcje samochodów](${url('/aukcje')}): lista trwających aukcji z filtrami (marka, model, paliwo, rocznik, cena, przebieg). Filtry działają w adresie, np. ${url('/aukcje?marka=Ford&model=Kuga')}.`,
    `- [Jak to działa](${url('/#jak-to-dziala')}): cztery kroki od wyboru auta do odbioru kluczyków.`,
    `- [Powiadomienia o modelu](${url('/#powiadomienia')}): zapis na oferty aut pasujących do kryteriów (z potwierdzeniem e-mailem).`,
    `- [Pytania i odpowiedzi](${url('/#faq')})`,
    `- Strona każdego auta (np. ${auta[0] ? url(auta[0].href) : url('/aukcje')}): galeria, dane techniczne, raport uszkodzeń z aukcji, czas do końca aukcji i formularz oferty PDF.`,
    '',
    '## Najczęstsze pytania',
    '',
    ...pytania.map((p) => `- **${p.q}** ${p.a}`),
    '',
    '## Aktualne aukcje według marek',
    '',
    ...marki.map(([m, n]) => `- [${m}](${url(`/aukcje?marka=${encodeURIComponent(m)}`)}): ${n} ${forma(n, 'auto', 'auta', 'aut')}`),
    '',
    '## Kontakt',
    '',
    `- E-mail: ${firma.email}`,
    ...(firma.telefon ? [`- Telefon: ${firma.telefon}`] : []),
    `- ${firma.podmiot}, ${firma.adres}, NIP ${firma.nip}`,
    '',
    '## Optional',
    '',
    `- [Polityka prywatności](${url('/polityka-prywatnosci')})`,
    `- [Polityka cookies](${url('/polityka-cookies')}): strona nie używa plików cookie.`,
    `- [Mapa strony](${url('/sitemap.xml')})`,
    '',
  ].join('\n');

  return new Response(tekst, { headers: { 'content-type': 'text/markdown; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
