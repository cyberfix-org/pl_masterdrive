/**
 * Formularze: wysyłka bez przeładowania (form[data-ajax]), modele marki (form[data-models])
 * i podgląd pasujących aut w formularzu powiadomień (form[data-matches-form]).
 * Bez JavaScriptu formularze działają zwykłym POST-em.
 */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function initAjax(form: HTMLFormElement) {
  if (form.dataset.ready) return;
  form.dataset.ready = '1';
  const time = form.querySelector<HTMLInputElement>('[data-time]');
  if (time) time.value = String(Date.now());
  const status = form.querySelector<HTMLElement>('[data-status]');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const body = Object.fromEntries(new FormData(form).entries());
    button?.setAttribute('aria-busy', 'true');
    if (status) {
      status.dataset.state = '';
      status.textContent = 'Wysyłam…';
    }
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (status) {
        status.dataset.state = data.ok ? 'ok' : 'error';
        status.textContent = data.message || (res.ok ? 'Gotowe.' : 'Coś poszło nie tak. Spróbuj ponownie.');
      }
      if (data.ok) {
        form.classList.add('is-sent');
        form.querySelectorAll<HTMLInputElement>('input[type="email"], input[name="telefon"], textarea').forEach((i) => (i.value = ''));
      }
    } catch {
      if (status) {
        status.dataset.state = 'error';
        status.textContent = 'Brak połączenia. Sprawdź internet i spróbuj ponownie.';
      }
    } finally {
      button?.removeAttribute('aria-busy');
    }
  });
}

const modelCache = new Map<string, { nazwa: string; ile: number }[]>();
async function models(marka: string) {
  if (!modelCache.has(marka)) {
    const res = await fetch(`/api/modele?marka=${encodeURIComponent(marka)}`);
    modelCache.set(marka, res.ok ? ((await res.json()).modele as { nazwa: string; ile: number }[]) : []);
  }
  return modelCache.get(marka)!;
}

function initModels(form: HTMLFormElement) {
  const make = form.querySelector<HTMLSelectElement>('[name="marka"]');
  const list = form.querySelector<HTMLDataListElement | HTMLSelectElement>('[data-models-list]');
  if (!make || !list) return;
  const fill = async () => {
    const m = make.value;
    const items = m ? await models(m) : [];
    if (list instanceof HTMLSelectElement) {
      const current = list.value;
      list.innerHTML =
        '<option value="">Wszystkie modele</option>' +
        items.filter((i) => i.ile > 0).map((i) => `<option value="${esc(i.nazwa)}"${i.nazwa === current ? ' selected' : ''}>${esc(i.nazwa)} (${i.ile})</option>`).join('');
      list.disabled = !m;
    } else {
      list.innerHTML = items.map((i) => `<option value="${esc(i.nazwa)}">${i.ile ? `${i.ile} na aukcjach` : ''}</option>`).join('');
    }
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
    const q = new URLSearchParams();
    for (const k of ['marka', 'model', 'od', 'do', 'cena']) {
      const v = String(f.get(k) || '').trim();
      if (v) q.set(k, v);
    }
    const my = ++seq;
    const res = await fetch(`/api/dopasowania?${q}`).catch(() => null);
    if (!res?.ok || my !== seq) return;
    const data = (await res.json()) as { total: number; auta: { nazwa: string; rok: number | null; cena: string; href: string; foto: string | null }[] };
    count.textContent = String(data.total);
    list.innerHTML = data.auta
      .map(
        (a) =>
          `<a href="${esc(a.href)}">${a.foto ? `<img src="${esc(a.foto)}" alt="" loading="lazy">` : '<span></span>'}<span class="m-name">${esc(a.nazwa)} ${a.rok ?? ''}</span><span class="m-price">${esc(a.cena)}</span></a>`,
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
