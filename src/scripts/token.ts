/**
 * Strony z linków w e-mailach (/newsletter/potwierdz?t=…, /newsletter/wypisz?t=…): kod z adresu trafia
 * do ukrytego pola formularza [data-token-form], który idzie do Netlify Forms. Kroki [data-krok]
 * przełączamy bez przeładowania.
 */
import { wyslij } from './netlify-forms';

const form = document.querySelector<HTMLFormElement>('form[data-token-form]');
const krok = (nazwa: string) =>
  document.querySelectorAll<HTMLElement>('[data-krok]').forEach((el) => (el.hidden = el.dataset.krok !== nazwa));

if (form) {
  const token = (new URLSearchParams(location.search).get('t') || '').trim();
  if (!/^[\w-]{20,64}$/.test(token)) {
    krok('brak');
  } else {
    form.querySelector<HTMLInputElement>('[data-token]')!.value = token;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      button?.setAttribute('aria-busy', 'true');
      try {
        await wyslij(form);
        krok('ok');
      } catch {
        krok('blad');
      } finally {
        button?.removeAttribute('aria-busy');
      }
    });
  }
}
