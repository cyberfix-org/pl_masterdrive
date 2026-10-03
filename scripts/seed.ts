/**
 * Wypełnia bazę przykładowymi autami premium (do prezentacji / dev).
 * Uruchom po inicjalizacji bazy: `tsx scripts/init-db.ts && tsx scripts/seed.ts`
 */
import { loadEnv } from './_env';
loadEnv();

import { createCar, countCars, getCarByVin } from '../src/lib/cars';
import { audiA8D4 } from './samples/audi-a8-d4';

/** Auta z prawdziwych ogłoszeń – dodawane zawsze, jeśli nie ma ich w bazie (po VIN). */
const realListings = [audiA8D4];

const sample = [
  {
    brand: 'Porsche', model: '911 Turbo S', year: 2023, price: 1190000, mileage: 8500, power: 650,
    engine: '3.8 Biturbo', fuel: 'benzyna', transmission: 'automatyczna', bodyType: 'coupe', drivetrain: 'AWD',
    color: 'Srebrny GT', featured: true,
    description: 'Flagowe 911 Turbo S w nienagannym stanie. Pełna historia serwisowa Porsche.',
    images: ['https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200&q=80'],
    features: ['Pakiet Sport Chrono', 'Ceramiczne hamulce PCCB', 'Dach panoramiczny', 'Kamera 360°', 'Burmester High-End'],
  },
  {
    brand: 'Lamborghini', model: 'Huracán EVO', year: 2022, price: 1390000, mileage: 6200, power: 640,
    engine: '5.2 V10', fuel: 'benzyna', transmission: 'automatyczna', bodyType: 'coupe', drivetrain: 'AWD',
    color: 'Verde Mantis', featured: true,
    description: 'Huracán EVO z napędem na cztery koła. Dźwięk wolnossącego V10 bez kompromisów.',
    images: ['https://images.unsplash.com/photo-1544636331-e26879cd4d9b?w=1200&q=80'],
    features: ['Lifting przedniej osi', 'Wydech sportowy', 'Carbon pakiet', 'Alcantara wnętrze'],
  },
  {
    brand: 'Mercedes-Benz', model: 'AMG GT 63 S', year: 2021, price: 740000, mileage: 24000, power: 639,
    engine: '4.0 V8 Biturbo', fuel: 'benzyna', transmission: 'automatyczna', bodyType: 'sedan', drivetrain: 'AWD',
    color: 'Czarny Obsydian', featured: true,
    description: 'Czterodrzwiowe AMG GT łączące osiągi supersamochodu z praktycznością limuzyny.',
    images: ['https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=80'],
    features: ['Pakiet Night', 'Fotele AMG Performance', 'Head-up display', 'Aktywne zawieszenie'],
  },
  {
    brand: 'Ferrari', model: 'Roma', year: 2022, price: 1290000, mileage: 4100, power: 620,
    engine: '3.9 V8 Biturbo', fuel: 'benzyna', transmission: 'automatyczna', bodyType: 'coupe', drivetrain: 'RWD',
    color: 'Grigio Titanio',
    description: 'Elegancka Ferrari Roma w duchu la nuova dolce vita. Stan idealny.',
    images: ['https://images.unsplash.com/photo-1592198084033-aade902d1aae?w=1200&q=80'],
    features: ['Pakiet Daytona', 'Magneride', 'Karbonowe kierownica', 'JBL Professional'],
  },
  {
    brand: 'Aston Martin', model: 'DB11 V8', year: 2020, price: 690000, mileage: 31000, power: 510,
    engine: '4.0 V8 Biturbo', fuel: 'benzyna', transmission: 'automatyczna', bodyType: 'coupe', drivetrain: 'RWD',
    color: 'Magnetic Silver',
    description: 'Brytyjski gran turismo z silnikiem AMG. Skóra i ręczne wykończenie.',
    images: ['https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?w=1200&q=80'],
    features: ['Pakiet skórzany Q', 'Bang & Olufsen', 'Kamera cofania', 'Adaptacyjne zawieszenie'],
  },
  {
    brand: 'BMW', model: 'M4 Competition', year: 2023, price: 469000, mileage: 12000, power: 510,
    engine: '3.0 R6 Biturbo', fuel: 'benzyna', transmission: 'automatyczna', bodyType: 'coupe', drivetrain: 'RWD',
    color: 'Isle of Man Green',
    description: 'M4 Competition z pakietem M Carbon. Czysta przyjemność z jazdy.',
    images: ['https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=80'],
    features: ['Fotele M Carbon', 'Pakiet M Driver', 'Laserowe reflektory', 'Harman Kardon'],
  },
  {
    brand: 'Audi', model: 'R8 V10 Performance', year: 2021, price: 820000, mileage: 18500, power: 620,
    engine: '5.2 V10', fuel: 'benzyna', transmission: 'automatyczna', bodyType: 'coupe', drivetrain: 'AWD',
    color: 'Daytona Grey',
    description: 'Ostatnie wcielenie R8 z wolnossącym V10. Codzienny supersamochód.',
    images: ['https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?w=1200&q=80'],
    features: ['Pakiet karbonowy', 'Magnetic Ride', 'Bang & Olufsen', 'Laser light'],
  },
  {
    brand: 'Tesla', model: 'Model S Plaid', year: 2023, price: 540000, mileage: 9800, power: 1020,
    engine: 'Tri-Motor', fuel: 'elektryczny', transmission: 'automatyczna', bodyType: 'sedan', drivetrain: 'AWD',
    color: 'Pearl White',
    description: 'Model S Plaid – 1020 KM i przyspieszenie 0-100 w 2,1 s. Przyszłość już dziś.',
    images: ['https://images.unsplash.com/photo-1617704548623-340376564e68?w=1200&q=80'],
    features: ['Autopilot', 'Yoke kierownica', 'Audio 22 głośniki', 'Szklany dach'],
  },
];

async function main() {
  for (const car of realListings) {
    if (car.vin && (await getCarByVin(car.vin))) continue;
    const created = await createCar(car);
    console.log(`✓ Dodano ogłoszenie: ${created.brand} ${created.model} (/cars/${created.slug})`);
  }

  const before = await countCars();
  if (before.total > realListings.length) {
    console.log(`Baza zawiera już ${before.total} aut – pomijam auta demonstracyjne. (Usuń je w panelu, aby zaseedować ponownie.)`);
    return;
  }
  for (const car of sample) {
    await createCar({ ...car, published: true });
  }
  console.log(`✓ Dodano ${sample.length} przykładowych aut.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('✗ Błąd seedowania:', err);
    process.exit(1);
  });
