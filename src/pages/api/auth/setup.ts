import type { APIRoute } from 'astro';
import {
  verifyToken,
  getAdminById,
  verifyTotp,
  enableTotp,
  createToken,
  cookieNames,
  sessionCookieOptions,
} from '../../../lib/auth';

export const prerender = false;

/**
 * Zatwierdza konfigurację 2FA: weryfikuje pierwszy kod z aplikacji
 * Google Authenticator i aktywuje TOTP dla konta.
 * Sekret kandydujący jest przekazywany w ukrytym polu formularza
 * (wygenerowany i wyświetlony jako QR na stronie /admin/setup).
 */
export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const form = await request.formData();
  const code = String(form.get('code') ?? '').trim();
  const secret = String(form.get('secret') ?? '').trim();

  const token = cookies.get(cookieNames.session)?.value;
  const payload = token ? await verifyToken(token) : null;
  if (!payload || !payload.pending) {
    return redirect('/admin/login');
  }

  const admin = await getAdminById(payload.sub);
  if (!admin) return redirect('/admin/login');

  if (!secret || !verifyTotp(code, secret)) {
    return redirect('/admin/setup?error=1');
  }

  await enableTotp(admin.id, secret);

  // 2FA aktywne -> pełna sesja.
  const session = await createToken({ sub: admin.id, email: admin.email, pending: false });
  cookies.set(cookieNames.session, session, sessionCookieOptions());

  const next = cookies.get('md_next')?.value;
  cookies.delete('md_next', { path: '/' });
  return redirect(next && next.startsWith('/admin') ? next : '/admin?setup=done');
};
