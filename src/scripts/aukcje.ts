/**
 * Lista /aukcje na statycznej stronie: dane wszystkich trwających aukcji są w JSON-ie #aukcje-dane,
 * karty pierwszej strony w siatce, a pozostałe w /dane/karty.html (data-reszta) – pobieramy je po
 * wyświetleniu strony albo od razu, gdy filtry z adresu ich potrzebują. Filtry, sortowanie i podział
 * na strony liczymy tutaj i przenosimy potrzebne karty do siatki.
 * Stan jest w adresie (/aukcje?marka=Ford&strona=2). Bez JavaScriptu widać pierwszą stronę.
 */
import { filtrowane, parseFilters, pasuje, sortuj, type AutoListy, type Filters } from '../lib/filtry';
import { forma, liczba } from '../lib/format';

const dane = document.getElementById('aukcje-dane');
const form = document.querySelector<HTMLFormElement>('[data-filters]');
const lista = document.querySelector<HTMLElement>('[data-lista]');

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const strzalka = (d: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const LEWO = strzalka('M14.5 6l-6 6 6 6');
const PRAWO = strzalka('M9.5 6l6 6-6 6');

if (dane && form && lista) {
  const naStrone = Number(dane.dataset.naStrone) || 24;
  const auta: AutoListy[] = JSON.parse(dane.textContent || '[]');
  const karty = new Map<number, HTMLElement>();
  lista.querySelectorAll<HTMLElement>('[data-auto]').forEach((el) => karty.set(Number(el.dataset.auto), el));

  // karty od drugiej strony: osobny plik, wczytywany raz (przy błędzie sieci – ponownie przy kolejnej potrzebie)
  let reszta: Promise<void> | null = null;
  let resztaJest = !dane.dataset.reszta;
  const wczytajReszte = (): Promise<void> =>
    (reszta ??= fetch(dane.dataset.reszta!)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((html) => {
        const t = document.createElement('template');
        t.innerHTML = html;
        t.content.querySelectorAll<HTMLElement>('[data-auto]').forEach((el) => {
          const id = Number(el.dataset.auto);
          if (!karty.has(id)) karty.set(id, el);
        });
        resztaJest = true;
      })
      .catch((e) => {
        console.warn('Nie udało się wczytać listy aut:', e);
        reszta = null;
      }));
  let ostatni: Filters | null = null;
  const pole = <T extends Element>(name: string) => form.elements.namedItem(name) as T | null;
  const model = pole<HTMLSelectElement>('model')!;
  const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel);
  const tytul = $('[data-tytul]');
  const ile = $('[data-ile]');
  const ileOpis = $('[data-ile-opis]');
  const pusto = $('[data-pusto]');
  const pustoTytul = $('[data-pusto-tytul]');
  const pustoOpis = $('[data-pusto-opis]');
  const strony = $('[data-strony]');
  const wyczysc = $('[data-wyczysc]');
  document.documentElement.classList.add('js-filters');

  const trwajace = () => {
    const now = Date.now();
    return auta.filter((a) => a.koniec == null || a.koniec > now);
  };

  function modele(marka: string, wybrany = '') {
    const m = new Map<string, { nazwa: string; ile: number }>();
    for (const a of trwajace()) {
      if (!marka || a.marka.toLowerCase() !== marka.toLowerCase() || !a.model) continue;
      const k = a.model.toLowerCase();
      m.set(k, { nazwa: m.get(k)?.nazwa ?? a.model, ile: (m.get(k)?.ile ?? 0) + 1 });
    }
    const lista = [...m.values()].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'));
    model.innerHTML =
      '<option value="">Wszystkie modele</option>' +
      lista
        .map((i) => `<option value="${esc(i.nazwa)}"${i.nazwa.toLowerCase() === wybrany.toLowerCase() ? ' selected' : ''}>${esc(i.nazwa)} (${i.ile})</option>`)
        .join('');
    model.disabled = !marka;
  }

  function doFormularza(f: Filters) {
    const ustaw = (name: string, v: string | number | undefined) => {
      const el = pole<HTMLInputElement | HTMLSelectElement>(name);
      if (!el) return;
      el.value = v == null ? '' : String(v);
      // wartość spoza listy (np. marka, której już nie ma na aukcjach) – zostaw pustą
      if (el instanceof HTMLSelectElement && el.value !== String(v ?? '')) {
        const opt = [...el.options].find((o) => o.value.toLowerCase() === String(v ?? '').toLowerCase());
        el.value = opt ? opt.value : '';
      }
    };
    ustaw('q', f.szukaj);
    ustaw('sort', f.sort);
    ustaw('marka', f.marka);
    ustaw('paliwo', f.paliwo);
    ustaw('rodzaj', f.rodzaj);
    ustaw('kraj', f.kraj);
    ustaw('od', f.rocznikOd);
    ustaw('cena', f.cenaDo);
    ustaw('przebieg', f.przebiegDo);
    modele(pole<HTMLSelectElement>('marka')!.value, f.model);
  }

  function zFormularza(): URLSearchParams {
    const q = new URLSearchParams();
    new FormData(form!).forEach((v, k) => {
      if (typeof v === 'string' && v.trim() && !(k === 'sort' && v === 'koniec')) q.set(k, v.trim());
    });
    return q;
  }

  function adres(q: URLSearchParams, strona: number) {
    const p = new URLSearchParams(q);
    p.delete('strona');
    if (strona > 1) p.set('strona', String(strona));
    return `/aukcje${p.size ? `?${p}` : ''}`;
  }

  function pager(strona: number, ileStron: number, q: URLSearchParams) {
    if (!strony) return;
    strony.hidden = ileStron < 2;
    if (ileStron < 2) return (strony.innerHTML = '');
    const wokol = [...new Set([1, strona - 1, strona, strona + 1, ileStron])].filter((p) => p >= 1 && p <= ileStron).sort((a, b) => a - b);
    const link = (p: number, html: string, extra = '') => `<a href="${esc(adres(q, p))}" data-strona="${p}"${extra}>${html}</a>`;
    let html = strona > 1 ? link(strona - 1, LEWO, ' rel="prev" aria-label="Poprzednia strona"') : `<span class="off">${LEWO}</span>`;
    wokol.forEach((p, i) => {
      if (i > 0 && p - wokol[i - 1] > 1) html += '<span class="gap">…</span>';
      html += p === strona ? `<span class="cur" aria-current="page">${p}</span>` : link(p, String(p));
    });
    html += strona < ileStron ? link(strona + 1, PRAWO, ' rel="next" aria-label="Następna strona"') : `<span class="off">${PRAWO}</span>`;
    strony.innerHTML = html;
  }

  function pokaz(f: Filters) {
    ostatni = f;
    const wynik = sortuj(trwajace().filter((a) => pasuje(a, f)), f.sort);
    const ileStron = Math.max(1, Math.ceil(wynik.length / naStrone));
    const strona = Math.min(f.strona, ileStron);
    const widoczne = wynik.slice((strona - 1) * naStrone, strona * naStrone);
    // brakuje kart spoza pierwszej strony – pokaż, co jest, i uzupełnij po wczytaniu reszty
    if (!resztaJest && widoczne.some((a) => !karty.has(a.id))) {
      void wczytajReszte().then(() => {
        if (resztaJest && ostatni === f) pokaz(f);
      });
    }
    karty.forEach((el) => (el.hidden = true));
    for (const a of widoczne) {
      const el = karty.get(a.id);
      if (!el) continue;
      el.hidden = false;
      lista!.append(el);
    }
    const filtr = filtrowane(f);
    if (ile) ile.textContent = liczba(wynik.length);
    if (ileOpis) ileOpis.textContent = `${forma(wynik.length, 'auto', 'auta', 'aut')}${filtr ? ' pasuje do filtrów' : ' na trwających aukcjach'}`;
    if (tytul) {
      const m = pole<HTMLSelectElement>('marka')!.value;
      tytul.innerHTML = m ? `${esc(m)} <em>${esc(model.value || 'z aukcji')}</em>` : 'Aukcje <em>samochodów</em>';
    }
    document.title = document.title.replace(/^.*?(?= · |$)/, f.marka ? `${f.marka}${f.model ? ' ' + f.model : ''} z aukcji` : 'Aukcje samochodów z Europy');
    if (pusto) pusto.hidden = wynik.length > 0;
    if (pustoTytul) pustoTytul.textContent = filtr ? 'Brak aut pasujących do filtrów' : 'Nowe aukcje już wkrótce';
    if (pustoOpis) {
      pustoOpis.textContent = filtr
        ? 'Zmień filtry albo zapisz się na powiadomienie – wyślemy ofertę, gdy takie auto pojawi się na aukcji.'
        : 'Aktualizujemy aukcje regularnie. Zapisz się na powiadomienia o modelu, który Cię interesuje.';
    }
    if (wyczysc) wyczysc.hidden = !filtr;
    pager(strona, ileStron, zFormularza());
  }

  /** Formularz powiadomień na tej stronie dostaje markę i model z filtrów (np. link „Powiadamiaj o …”). */
  function powiadomienia(f: Filters) {
    const news = document.querySelector<HTMLFormElement>('form[name="powiadomienia"]');
    if (!news || !f.marka) return;
    const m = news.elements.namedItem('marka') as HTMLSelectElement | null;
    const opt = m && [...m.options].find((o) => o.value.toLowerCase() === f.marka!.toLowerCase());
    if (!m || !opt) return;
    m.value = opt.value;
    m.dispatchEvent(new Event('change', { bubbles: true }));
    const mod = news.elements.namedItem('model') as HTMLInputElement | null;
    if (mod && f.model) {
      mod.value = f.model;
      mod.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  const zAdresu = () => parseFilters(new URLSearchParams(location.search));
  const start = zAdresu();
  doFormularza(start);
  pokaz(start);
  // po starcie skryptu formularzy (forms.ts), żeby jego nasłuch zmian marki już działał
  setTimeout(() => powiadomienia(start), 0);
  // reszta kart w wolnej chwili po załadowaniu strony – filtry i strony działają potem od razu
  const wTle = () => ('requestIdleCallback' in window ? requestIdleCallback(() => void wczytajReszte(), { timeout: 3000 }) : setTimeout(() => void wczytajReszte(), 1500));
  if (!resztaJest) {
    if (document.readyState === 'complete') wTle();
    else addEventListener('load', wTle, { once: true });
  }

  let t = 0;
  const zmiana = () => {
    const q = zFormularza();
    history.replaceState(null, '', adres(q, 1));
    pokaz(parseFilters(q));
  };
  // telefon: rzadziej używane filtry pod przyciskiem „Więcej filtrów” (z liczbą ustawionych)
  const wiecej = $('[data-wiecej]');
  const wiecejPrzycisk = $('[data-wiecej-przycisk]');
  const wiecejIle = $('[data-wiecej-ile]');
  const ileWiecej = () => {
    const n = wiecej ? [...wiecej.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name]')].filter((p) => p.value).length : 0;
    if (wiecejIle) wiecejIle.textContent = n ? String(n) : '';
  };
  wiecejPrzycisk?.addEventListener('click', () => {
    const otwarte = form.classList.toggle('is-wiecej');
    wiecejPrzycisk.setAttribute('aria-expanded', String(otwarte));
    if (otwarte) wiecej?.querySelector<HTMLElement>('[name]')?.focus({ preventScroll: true });
  });
  form.addEventListener('change', ileWiecej);
  form.addEventListener('input', ileWiecej);
  ileWiecej();
  form.addEventListener('change', (e) => {
    const el = e.target as HTMLElement;
    if (el instanceof HTMLSelectElement && el.name === 'marka') modele(el.value);
    if (el instanceof HTMLSelectElement) zmiana();
  });
  form.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.type === 'number' || el.type === 'search') {
      clearTimeout(t);
      t = window.setTimeout(zmiana, 350);
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    zmiana();
  });
  strony?.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-strona]');
    if (!a) return;
    e.preventDefault();
    history.pushState(null, '', a.getAttribute('href'));
    pokaz(zAdresu());
    form.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  window.addEventListener('popstate', () => {
    const f = zAdresu();
    doFormularza(f);
    ileWiecej();
    pokaz(f);
  });
}
