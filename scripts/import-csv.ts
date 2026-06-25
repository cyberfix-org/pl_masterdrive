/**
 * Import aut z pliku CSV w linii poleceń.
 * Użycie: tsx scripts/import-csv.ts data/sample-cars.csv [--update-vin]
 */
import { loadEnv } from './_env';
loadEnv();

import { readFileSync } from 'node:fs';
import { importCarsFromCsv } from '../src/lib/csv';

async function main() {
  const path = process.argv[2];
  if (!path) {
    console.error('Podaj ścieżkę do pliku CSV: tsx scripts/import-csv.ts <plik.csv>');
    process.exit(1);
  }
  const updateByVin = process.argv.includes('--update-vin');
  const content = readFileSync(path, 'utf-8');
  const result = await importCarsFromCsv(content, { updateByVin, defaultPublished: true });

  console.log('Wynik importu:');
  console.log(`  Dodano:          ${result.created}`);
  console.log(`  Zaktualizowano:  ${result.updated}`);
  console.log(`  Pominięto:       ${result.skipped}`);
  console.log(`  Wierszy łącznie: ${result.total}`);
  if (result.errors.length) {
    console.log('Błędy:');
    for (const e of result.errors) console.log(`  Wiersz ${e.row}: ${e.message}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('✗ Błąd:', err);
    process.exit(1);
  });
