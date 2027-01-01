/**
 * Formularze: wysyłka bez przeładowania (form[data-ajax]), podpowiedzi modeli marki (form[data-models])
 * i podgląd pasujących aut w formularzu powiadomień (form[data-matches-form]).
 *
 * Strona na Netlify jest statyczna: formularze przyjmuje Netlify Forms, a zgłoszenia odbiera serwis na
 * komputerze z bazą (scripts/serwis.ts). Modele i pasujące auta liczymy z plików /dane/*.json
 * publikowanych razem ze stroną. Bez JavaScriptu formularze idą zwykłym POST-em (strona /dziekujemy).
 */
import { pasujeDoPowiadomienia } from '../lib/filtry';
import { zl } from '../lib/format';
import { odnow, potwierdz } from './captcha';
import { wyslij } from './netlify-forms';

interface AutoPowiadomien {
  marka: string;
  model: string;
  nazwa: string;
  rok: number | null;
  cena: number | null;
  koniec: number | null;
  href: string;
  foto: string | null;
}

const KONTAKT = 'kontakt@masterdrive.eu';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Sprawdzenia, które wcześniej robił serwer – teraz przed wysłaniem (serwis i tak sprawdza je drugi raz). */
function blad(form: HTMLFormElement): string | null {
  const d = new FormData(form);
  const email = String(d.get('email') ?? '').trim();
  if (form.querySelector('[name="email"]') && !/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i.test(email)) return 'Podaj poprawny adres e-mail.';
  if (form.querySelector('select[name="marka"][required]') && !d.get('marka')) return 'Wybierz markę.';
  if (form.querySelector('[name="zgoda"][required]') && !d.get('zgoda')) return 'Zaznacz zgodę na powiadomienia e-mailem.';
  const od = Number(d.get('od') || 0);
  const doRoku = Number(d.get('do') || 0);
  if (od && doRoku && od > doRoku) return 'Rocznik „od” jest późniejszy niż „do”.';
  return null;
}

function initAjax(form: HTMLFormElement) {
  if (form.dataset.ready) return;
  form.dataset.ready = '1';
  const time = form.querySelector<HTMLInputElement>('[data-time]');
  if (time) time.value = String(Date.now());
  const status = form.querySelector<HTMLElement>('[data-status]');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const pokaz = (state: string, text: string) => {
    if (!status) return;
    status.dataset.state = state;
    status.textContent = text;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const problem = blad(form);
    if (problem) return pokaz('error', problem);
    button?.setAttribute('aria-busy', 'true');
    pokaz('', 'Wysyłam…');
    try {
      try {
        await potwierdz(form);
      } catch {
        return pokaz('error', 'Nie udało się potwierdzić, że nie jesteś robotem. Spróbuj ponownie za chwilę.');
      }
      await wyslij(form);
      odnow(form);
      const extra = form.querySelector<HTMLInputElement>('[name="powiadomienia"]')?.checked ? form.dataset.okPowiadomienia : '';
      pokaz('ok', [form.dataset.ok || 'Gotowe.', extra].filter(Boolean).join(' '));
      form.classList.add('is-sent');
      form.querySelectorAll<HTMLInputElement>('input[type="email"], input[name="telefon"], textarea').forEach((i) => (i.value = ''));
    } catch {
      pokaz('error', `Nie udało się wysłać. Sprawdź internet i spróbuj ponownie albo napisz do nas: ${KONTAKT}.`);
    } finally {
      button?.removeAttribute('aria-busy');
    }
  });
}

/** Dane publikowane razem ze stroną (src/pages/dane/*.json.ts) – pobierane raz, gdy są potrzebne. */
const pobrane = new Map<string, Promise<unknown>>();
function dane<T>(plik: string, pusto: T): Promise<T> {
  if (!pobrane.has(plik)) {
    pobrane.set(
      plik,
      fetch(`/dane/${plik}`)
        .then((r) => (r.ok ? r.json() : pusto))
        .catch(() => pusto),
    );
  }
  return pobrane.get(plik) as Promise<T>;
}

async function models(marka: string) {
  const wszystkie = await dane<Record<string, { nazwa: string; ile: number }[]>>('modele.json', {});
  const klucz = Object.keys(wszystkie).find((k) => k.toLowerCase() === marka.toLowerCase());
  return klucz ? wszystkie[klucz] : [];
}

function initModels(form: HTMLFormElement) {
  const make = form.querySelector<HTMLSelectElement>('[name="marka"]');
  const list = form.querySelector<HTMLDataListElement>('datalist[data-models-list]');
  if (!make || !list) return;
  const fill = async () => {
    const items = make.value ? await models(make.value) : [];
    list.innerHTML = items.map((i) => `<option value="${esc(i.nazwa)}">${i.ile ? `${i.ile} na aukcjach` : ''}</option>`).join('');
  };
  make.addEventListener('change', () => {
    const model = form.querySelector<HTMLInputElement>('input[name="model"]');
    if (model) model.value = '';
    fill();
  });
  if (make.value) fill();
}

function initMatches(form: HTMLFormElement) {
  const box = document.querySelector<HTMLElement>('[data-matches]');
  const count = document.querySelector<HTMLElement>('[data-matches-count]');
  const list = document.querySelector<HTMLElement>('[data-matches-list]');
  if (!box || !count || !list) return;
  let timer = 0;
  let seq = 0;
  const update = async () => {
    const f = new FormData(form);
    const marka = String(f.get('marka') || '');
    if (!marka) {
      box.hidden = true;
      return;
    }
    const liczba = (k: string) => Number(String(f.get(k) || '').replace(/\s/g, '')) || null;
    const kryteria = { marka, model: String(f.get('model') || '').trim() || null, rocznikOd: liczba('od'), rocznikDo: liczba('do'), cenaDo: liczba('cena') };
    const my = ++seq;
    const auta = await dane<AutoPowiadomien[]>('auta.json', []);
    if (my !== seq) return;
    const teraz = Date.now();
    const pasujace = auta
      .filter((a) => (a.koniec == null || a.koniec > teraz) && pasujeDoPowiadomienia(a, kryteria))
      .sort((a, b) => (a.koniec ?? Infinity) - (b.koniec ?? Infinity));
    count.textContent = String(pasujace.length);
    list.innerHTML = pasujace
      .slice(0, 3)
      .map(
        (a) =>
          `<a href="${esc(a.href)}">${a.foto ? `<img src="${esc(a.foto)}" alt="" loading="lazy">` : '<span></span>'}<span class="m-name">${esc(a.nazwa)} ${a.rok ?? ''}</span><span class="m-price">${esc(zl(a.cena))}</span></a>`,
      )
      .join('');
    box.hidden = false;
  };
  form.addEventListener('input', (e) => {
    const name = (e.target as HTMLInputElement).name;
    if (!['marka', 'model', 'od', 'do', 'cena'].includes(name)) return;
    clearTimeout(timer);
    timer = window.setTimeout(update, 350);
  });
  form.addEventListener('change', () => {
    clearTimeout(timer);
    timer = window.setTimeout(update, 150);
  });
  if (new FormData(form).get('marka')) update();
}

document.querySelectorAll<HTMLFormElement>('form[data-ajax]').forEach(initAjax);
document.querySelectorAll<HTMLFormElement>('form[data-models]').forEach(initModels);
document.querySelectorAll<HTMLFormElement>('form[data-matches-form]').forEach(initMatches);
