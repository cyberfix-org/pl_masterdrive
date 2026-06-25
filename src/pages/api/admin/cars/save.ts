import type { APIRoute } from 'astro';
import { createCar, updateCar, type CarInput } from '../../../../lib/cars';

export const prerender = false;

function parseLines(value: string): string[] {
  return value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const POST: APIRoute = async ({ request, redirect }) => {
  const form = await request.formData();
  const get = (k: string) => String(form.get(k) ?? '').trim();
  const id = get('id');

  const input: CarInput = {
    brand: get('brand'),
    model: get('model'),
    year: parseInt(get('year'), 10) || new Date().getFullYear(),
    price: parseFloat(get('price')) || 0,
    currency: get('currency') || 'PLN',
    mileage: parseInt(get('mileage'), 10) || 0,
    power: parseInt(get('power'), 10) || 0,
    engine: get('engine') || null,
    fuel: get('fuel') || 'benzyna',
    transmission: get('transmission') || 'automatyczna',
    bodyType: get('bodyType') || 'coupe',
    drivetrain: get('drivetrain') || null,
    color: get('color') || null,
    vin: get('vin') || null,
    description: get('description') || null,
    images: parseLines(get('images')),
    features: parseLines(get('features')),
    published: form.get('published') === '1',
    featured: form.get('featured') === '1',
    sold: form.get('sold') === '1',
  };

  if (!input.brand || !input.model) {
    return redirect('/admin/cars/new?error=required');
  }

  if (id) {
    await updateCar(id, input);
  } else {
    await createCar(input);
  }

  return redirect('/admin/cars?saved=1');
};
