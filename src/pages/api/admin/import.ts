import type { APIRoute } from 'astro';
import { importCarsFromCsv } from '../../../lib/csv';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const form = await request.formData();
  const file = form.get('file');
  const pasted = String(form.get('content') ?? '');
  const updateByVin = form.get('updateByVin') === '1';
  const defaultPublished = form.get('publish') === '1';

  let content = pasted;
  if (file && file instanceof File && file.size > 0) {
    content = await file.text();
  }

  if (!content.trim()) {
    cookies.set('md_import_result', JSON.stringify({ error: 'Nie przesłano żadnych danych CSV.' }), {
      path: '/admin',
      maxAge: 60,
      httpOnly: true,
      sameSite: 'lax',
    });
    return redirect('/admin/import');
  }

  try {
    const result = await importCarsFromCsv(content, { updateByVin, defaultPublished });
    cookies.set('md_import_result', JSON.stringify(result), {
      path: '/admin',
      maxAge: 60,
      httpOnly: true,
      sameSite: 'lax',
    });
  } catch (err) {
    cookies.set('md_import_result', JSON.stringify({ error: err instanceof Error ? err.message : 'Błąd importu.' }), {
      path: '/admin',
      maxAge: 60,
      httpOnly: true,
      sameSite: 'lax',
    });
  }

  return redirect('/admin/import');
};
