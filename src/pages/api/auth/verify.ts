import type { APIRoute } from 'astro';
import { verifyToken, getAdminById, verifyTotp, createToken, cookieNames, sessionCookieOptions } from '../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const form = await request.formData();
  const code = String(form.get('code') ?? '').trim();

  const token = cookies.get(cookieNames.session)?.value;
  const payload = token ? await verifyToken(token) : null;
  if (!payload || !payload.pending) {
    return redirect('/admin/login');
  }

  const admin = await getAdminById(payload.sub);
  if (!admin || !admin.totpSecret) {
    return redirect('/admin/login');
  }

  if (!verifyTotp(code, admin.totpSecret)) {
    return redirect('/admin/verify?error=1');
  }

  // Kod poprawny -> pełna sesja.
  const session = await createToken({ sub: admin.id, email: admin.email, pending: false });
  cookies.set(cookieNames.session, session, sessionCookieOptions());

  const next = cookies.get('md_next')?.value;
  cookies.delete('md_next', { path: '/' });
  return redirect(next && next.startsWith('/admin') ? next : '/admin');
};
