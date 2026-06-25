import type { APIRoute } from 'astro';
import { getAdminById, verifyPassword, setAdminPassword } from '../../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect, locals }) => {
  if (!locals.admin) return redirect('/admin/login');
  const form = await request.formData();
  const current = String(form.get('current') ?? '');
  const password = String(form.get('password') ?? '');
  const confirm = String(form.get('confirm') ?? '');

  const admin = await getAdminById(locals.admin.id);
  if (!admin || !verifyPassword(current, admin.passwordHash)) {
    return redirect('/admin/account?error=password');
  }
  if (password.length < 8) return redirect('/admin/account?error=short');
  if (password !== confirm) return redirect('/admin/account?error=match');

  await setAdminPassword(admin.id, password);
  return redirect('/admin/account?msg=password');
};
