import type { APIRoute } from 'astro';
import { countAdmins, createAdmin, createToken, cookieNames, sessionCookieOptions } from '../../../lib/auth';

export const prerender = false;

/**
 * Bootstrap pierwszego administratora (działa tylko, gdy baza nie ma jeszcze kont).
 * Po utworzeniu konta przechodzi do konfiguracji 2FA.
 */
export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  if ((await countAdmins()) > 0) {
    return redirect('/admin/login');
  }

  const form = await request.formData();
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const password = String(form.get('password') ?? '');
  const confirm = String(form.get('confirm') ?? '');
  const name = String(form.get('name') ?? '').trim() || undefined;

  if (!email || !email.includes('@')) {
    return redirect('/admin/setup-first?error=email');
  }
  if (password.length < 8) {
    return redirect('/admin/setup-first?error=password');
  }
  if (password !== confirm) {
    return redirect('/admin/setup-first?error=confirm');
  }

  const admin = await createAdmin(email, password, name);

  // Wystaw sesję pending i przejdź do konfiguracji 2FA.
  const token = await createToken({ sub: admin.id, email: admin.email, pending: true }, 60 * 15);
  cookies.set(cookieNames.session, token, sessionCookieOptions(60 * 15));
  return redirect('/admin/setup');
};
