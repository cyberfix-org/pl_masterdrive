/** Dane firmy i ustawienia strony. Dane firmy są te same co w nagłówku ofert PDF (oferta.yaml). */
export const firma = {
  marka: 'MasterDrive',
  /** Pełna nazwa firmy (administrator danych w polityce prywatności), np. „… sp. z o.o.”. */
  podmiot: process.env.FIRMA_PODMIOT || 'MasterDrive',
  adres: 'ul. Długa 29, 00-238 Warszawa',
  nip: '525-292-77-10',
  email: 'kontakt@masterdrive.eu',
  telefon: process.env.FIRMA_TELEFON || '',
};

export const SITE_URL = (process.env.SITE_URL || 'http://localhost:4321').replace(/\/+$/, '');

/** Aut na stronie listy aukcji. */
export const NA_STRONE = 24;

/** Zgody zapisywane razem z formularzem (rozliczalność RODO: jaką treść klient zaakceptował). */
export const ZGODA_POWIADOMIENIA =
  'Zgadzam się na otrzymywanie od MasterDrive e-mailem ofert aut z aukcji pasujących do moich kryteriów. ' +
  'Zgodę mogę wycofać w każdej chwili linkiem w każdej wiadomości.';
export const INFO_OFERTA =
  'Dane z formularza przetwarzamy, aby przygotować i wysłać ofertę, o którą prosisz (art. 6 ust. 1 lit. b RODO).';
