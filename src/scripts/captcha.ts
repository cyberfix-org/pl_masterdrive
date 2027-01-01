/**
 * CAPTCHA w formularzach (widżet ALTCHA, src/lib/captcha.ts). Widżet ładujemy dopiero, gdy formularz
 * zbliża się do ekranu albo dostaje fokus – nie obciąża startu strony. Zagadkę zaczyna liczyć, gdy
 * użytkownik zacznie wypełniać formularz (auto="onfocus"), więc przy wysyłce zwykle jest już gotowa.
 */
import { POLE_WIDZETU } from './netlify-forms';

type Widzet = HTMLElement & {
  getState?: () => string;
  verify?: () => Promise<{ payload?: string } | null>;
  reset?: () => void;
};

let modul: Promise<void> | null = null;

/** Widżet w wersji „external” (style i worker jako osobne pliki – działa ze ścisłym CSP strony). */
function zaladuj(): Promise<void> {
  modul ??= (async () => {
    await import('altcha/external');
    // styl widżetu jest w CSS strony (import w Captcha.astro) – dynamiczny import CSS nie działa przy CSS
    // wbudowanym w HTML (inlineStylesheets: 'always')
    const [{ default: Pbkdf2Worker }] = await Promise.all([import('altcha/workers/pbkdf2?worker'), import('altcha/i18n/pl')]);
    const altcha = (globalThis as unknown as { $altcha: { algorithms: Map<string, () => Worker> } }).$altcha;
    altcha.algorithms.set('PBKDF2/SHA-256', () => new Pbkdf2Worker());
  })();
  return modul;
}

const widzet = (form: HTMLFormElement) => form.querySelector<Widzet>('altcha-widget');
const pole = (form: HTMLFormElement) => form.querySelector<HTMLInputElement>('[data-captcha-pole]');
const rozwiazanie = (form: HTMLFormElement) => form.querySelector<HTMLInputElement>(`input[name="${POLE_WIDZETU}"]`)?.value || '';

/** Przed wysyłką: rozwiązana zagadka w stałym polu „altcha” formularza. Rzuca błąd, gdy się nie uda. */
export async function potwierdz(form: HTMLFormElement): Promise<void> {
  const w = widzet(form);
  const p = pole(form);
  if (!w || !p) return; // CAPTCHA wyłączona przy publikacji
  await zaladuj();
  await customElements.whenDefined('altcha-widget');
  let payload = w.getState?.() === 'verified' ? rozwiazanie(form) : '';
  if (!payload) payload = (await w.verify?.())?.payload || rozwiazanie(form);
  if (!payload) throw new Error('captcha');
  p.value = payload;
}

/** Po wysłaniu: nowa zagadka (każdej można użyć tylko raz). */
export function odnow(form: HTMLFormElement): void {
  const p = pole(form);
  if (p) p.value = '';
  widzet(form)?.reset?.();
}

function przygotuj(form: HTMLFormElement) {
  const w = widzet(form);
  if (!w) return;
  // stałe pole zawsze odpowiada stanowi widżetu (np. po wygaśnięciu zagadki wraca do pustego)
  w.addEventListener('statechange', (e) => {
    const p = pole(form);
    const d = (e as CustomEvent<{ state?: string; payload?: string }>).detail;
    if (p) p.value = d?.state === 'verified' ? d.payload || rozwiazanie(form) : '';
  });
  const start = () => void zaladuj().catch((e) => console.warn('CAPTCHA niedostępna:', e));
  form.addEventListener('focusin', start, { once: true });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (wpisy) => {
        if (wpisy.some((w) => w.isIntersecting)) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(form);
  }
}

document.querySelectorAll<HTMLFormElement>('form[data-ajax]').forEach(przygotuj);
