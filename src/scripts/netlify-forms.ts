/** Pole, które tworzy sam widżet CAPTCHA (src/components/Captcha.astro) – nie wysyłamy go: rozwiązanie
 * idzie w stałym polu „altcha”, a pól spoza HTML z wdrożenia Netlify Forms i tak nie zapisuje. */
export const POLE_WIDZETU = 'altcha-widzet';

/** POST na „/” jako zwykły formularz – tak przyjmuje go Netlify Forms (JSON-a nie przyjmuje). */
export async function wyslij(form: HTMLFormElement): Promise<void> {
  const body = new URLSearchParams();
  new FormData(form).forEach((v, k) => {
    if (typeof v === 'string' && k !== POLE_WIDZETU) body.append(k, v);
  });
  const res = await fetch('/', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}
