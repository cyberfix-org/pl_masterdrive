import { defineMiddleware } from 'astro:middleware';
import { verifyToken, cookieNames } from './lib/auth';

/** Ścieżki panelu dostępne całkowicie bez logowania. */
const PUBLIC_ADMIN_PATHS = ['/admin/login', '/admin/setup-first'];
/** Ścieżki dostępne w stanie "pending" (hasło OK, brak jeszcze kodu TOTP). */
const PENDING_ADMIN_PATHS = ['/admin/verify', '/admin/setup'];

export const onRequest = defineMiddleware(async (context, next) => {
  const { url, cookies, locals, redirect } = context;
  const path = url.pathname;

  let pending = false;
  const token = cookies.get(cookieNames.session)?.value;
  if (token) {
    const payload = await verifyToken(token);
    if (payload) {
      if (payload.pending) pending = true;
      else locals.admin = { id: payload.sub, email: payload.email };
    }
  }

  const isAdminArea = path === '/admin' || path.startsWith('/admin/');
  const isApiAdmin = path.startsWith('/api/admin');

  if (!isAdminArea && !isApiAdmin) return next();
  if (locals.admin) return next();

  // Niezalogowany / pending poniżej.
  const isFullyPublic = PUBLIC_ADMIN_PATHS.some((p) => path === p);
  const isPendingPath = PENDING_ADMIN_PATHS.some((p) => path === p);

  if (isFullyPublic) return next();
  if (pending && isPendingPath) return next();

  if (isApiAdmin) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  }

  if (pending) return redirect('/admin/verify');
  const nextParam = encodeURIComponent(path + url.search);
  return redirect(`/admin/login?next=${nextParam}`);
});
