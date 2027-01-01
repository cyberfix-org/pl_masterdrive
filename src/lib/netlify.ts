/**
 * Netlify API (https://api.netlify.com/api/v1) – tylko to, czego potrzebuje serwis zgłoszeń: lista
 * formularzy strony, ich zgłoszenia i usuwanie zgłoszeń już przeniesionych do bazy.
 * Ustawienia: NETLIFY_AUTH_TOKEN (osobisty token z app.netlify.com → User settings → Applications)
 * i NETLIFY_SITE_ID (Project configuration → General → Project ID).
 */
const API = 'https://api.netlify.com/api/v1';
const NA_STRONE = 100;

export interface Formularz {
  id: string;
  name: string;
}

export interface Zgloszenie {
  id: string;
  created_at: string;
  data: Record<string, unknown>;
}

export class NetlifyApi {
  constructor(
    private readonly token: string,
    private readonly siteId: string,
  ) {
    if (!token || !siteId) throw new Error('Ustaw NETLIFY_AUTH_TOKEN i NETLIFY_SITE_ID (instrukcja: NETLIFY.md)');
  }

  static zEnv(): NetlifyApi {
    return new NetlifyApi(process.env.NETLIFY_AUTH_TOKEN?.trim() || '', process.env.NETLIFY_SITE_ID?.trim() || '');
  }

  private async zapytanie(sciezka: string, method = 'GET', body?: unknown): Promise<Response> {
    const res = await fetch(API + sciezka, {
      method,
      headers: {
        authorization: `Bearer ${this.token}`,
        'user-agent': 'masterdrive-serwis',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const tekst = (await res.text().catch(() => '')).slice(0, 200);
      throw new Error(`Netlify ${method} ${sciezka.split('?')[0]}: HTTP ${res.status} ${tekst}`);
    }
    return res;
  }

  async formularze(): Promise<Formularz[]> {
    return (await this.zapytanie(`/sites/${encodeURIComponent(this.siteId)}/forms`)).json();
  }

  /** Zgłoszenia formularza: zweryfikowane albo (spam = true) odrzucone przez filtr spamu Netlify. */
  async zgloszenia(formId: string, spam = false): Promise<Zgloszenie[]> {
    const out: Zgloszenie[] = [];
    for (let strona = 1; strona <= 50; strona++) {
      const q = new URLSearchParams({ per_page: String(NA_STRONE), page: String(strona) });
      if (spam) q.set('state', 'spam');
      const czesc: Zgloszenie[] = await (await this.zapytanie(`/forms/${encodeURIComponent(formId)}/submissions?${q}`)).json();
      out.push(...czesc);
      if (czesc.length < NA_STRONE) break;
    }
    return out;
  }

  async usun(zgloszenieId: string): Promise<void> {
    await this.zapytanie(`/submissions/${encodeURIComponent(zgloszenieId)}`, 'DELETE');
  }

  /**
   * Zmienna środowiskowa funkcji Netlify tej strony (np. ALTCHA_SECRET dla /api/captcha). Funkcje
   * widzą nową wartość od następnej publikacji, dlatego serwis ustawia ją tuż przed `netlify deploy`.
   */
  async ustawZmienna(klucz: string, wartosc: string): Promise<void> {
    const strona: { account_id?: string } = await (await this.zapytanie(`/sites/${encodeURIComponent(this.siteId)}`)).json();
    if (!strona.account_id) throw new Error('Netlify: brak account_id strony');
    const baza = `/accounts/${encodeURIComponent(strona.account_id)}/env`;
    const q = `?site_id=${encodeURIComponent(this.siteId)}`;
    // bez „scopes”: zawężanie zakresu zmiennej wymaga płatnego planu; domyślnie widzą ją też funkcje
    const zmienna = { key: klucz, values: [{ context: 'all', value: wartosc }] };
    const obecna: { values?: { context?: string; value?: string }[] } | null = await this.zapytanie(`${baza}/${encodeURIComponent(klucz)}${q}`).then(
      (r) => r.json(),
      (e: Error) => (/HTTP 404/.test(e.message) ? null : Promise.reject(e)),
    );
    if (obecna?.values?.length === 1 && obecna.values[0].context === 'all' && obecna.values[0].value === wartosc) return;
    if (obecna) await this.zapytanie(`${baza}/${encodeURIComponent(klucz)}${q}`, 'PUT', zmienna);
    else await this.zapytanie(`${baza}${q}`, 'POST', [zmienna]);
  }
}
