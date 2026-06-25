import type { APIRoute } from 'astro';
import { getAdminByEmail, verifyPassword, createToken, cookieNames, sessionCookieOptions } from '../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const form = await request.formData();
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const password = String(form.get('password') ?? '');
  const next = String(form.get('next') ?? '/admin');

  const fail = () => redirect('/admin/login?error=1&' + new URLSearchParams({ email }).toString());

  if (!email || !password) return fail();

  const admin = await getAdminByEmail(email);
  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return fail();
  }

  // Hasło poprawne -> wystaw sesję pending (oczekuje na 2FA).
  const token = await createToken({ sub: admin.id, email: admin.email, pending: true }, 60 * 15);
  cookies.set(cookieNames.session, token, sessionCookieOptions(60 * 15));

  // Zapamiętaj docelowy adres po zalogowaniu.
  if (next && next.startsWith('/admin')) {
    cookies.set('md_next', next, { ...sessionCookieOptions(60 * 15), httpOnly: true });
  }

  // Jeśli 2FA nie jest skonfigurowane -> wymuś konfigurację.
  if (!admin.totpEnabled || !admin.totpSecret) {
    return redirect('/admin/setup');
  }
  return redirect('/admin/verify');
};
