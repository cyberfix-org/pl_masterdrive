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

  private async zapytanie(sciezka: string, method = 'GET'): Promise<Response> {
    const res = await fetch(API + sciezka, {
      method,
      headers: { authorization: `Bearer ${this.token}`, 'user-agent': 'masterdrive-serwis' },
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
}
