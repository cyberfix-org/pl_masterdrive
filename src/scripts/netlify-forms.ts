/** POST na „/” jako zwykły formularz – tak przyjmuje go Netlify Forms (JSON-a nie przyjmuje). */
export async function wyslij(form: HTMLFormElement): Promise<void> {
  const body = new URLSearchParams();
  new FormData(form).forEach((v, k) => {
    if (typeof v === 'string') body.append(k, v);
  });
  const res = await fetch('/', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}
