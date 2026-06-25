import type { APIRoute } from 'astro';
import { deleteCars } from '../../../../lib/cars';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect }) => {
  const form = await request.formData();
  const ids = form.getAll('ids').map(String).filter(Boolean);
  await deleteCars(ids);
  return redirect(`/admin/cars?deleted=${ids.length}`);
};
