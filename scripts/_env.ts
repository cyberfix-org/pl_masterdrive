/**
 * Wczytuje zmienne z pliku .env do process.env (jeśli istnieje).
 * Korzysta z wbudowanego process.loadEnvFile() (Node ≥ 20.12).
 */
export function loadEnv(): void {
  try {
    // @ts-ignore – dostępne w Node 20.12+/22
    if (typeof process.loadEnvFile === 'function') {
      // @ts-ignore
      process.loadEnvFile();
    }
  } catch {
    // brak pliku .env – używamy zmiennych ze środowiska
  }
}
