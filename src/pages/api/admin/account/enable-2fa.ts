import type { APIRoute } from 'astro';
import { verifyTotp, enableTotp } from '../../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect, locals }) => {
  if (!locals.admin) return redirect('/admin/login');
  const form = await request.formData();
  const secret = String(form.get('secret') ?? '').trim();
  const code = String(form.get('code') ?? '').trim();

  if (!secret || !verifyTotp(code, secret)) {
    return redirect('/admin/account?reconfig=1&error=code');
  }

  await enableTotp(locals.admin.id, secret);
  return redirect('/admin/account?msg=totp');
};
