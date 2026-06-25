import type { APIRoute } from 'astro';
import { deleteCar } from '../../../../../lib/cars';

export const prerender = false;

export const POST: APIRoute = async ({ params, redirect }) => {
  if (params.id) {
    await deleteCar(params.id);
  }
  return redirect('/admin/cars?deleted=1');
};
