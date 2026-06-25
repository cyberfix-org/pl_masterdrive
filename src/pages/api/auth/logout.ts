import type { APIRoute } from 'astro';
import { cookieNames } from '../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ cookies, redirect }) => {
  cookies.delete(cookieNames.session, { path: '/' });
  cookies.delete('md_next', { path: '/' });
  return redirect('/admin/login');
};

export const GET = POST;
