const plNumber = new Intl.NumberFormat('pl-PL');

export function formatPrice(value: number, currency = 'PLN'): string {
  try {
    return new Intl.NumberFormat('pl-PL', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${plNumber.format(Math.round(value))} ${currency}`;
  }
}

export function formatNumber(value: number): string {
  return plNumber.format(value);
}

export function formatMileage(value: number): string {
  return `${plNumber.format(value)} km`;
}

export function formatPower(value: number): string {
  return value > 0 ? `${plNumber.format(value)} KM` : '—';
}

const FUEL_LABELS: Record<string, string> = {
  benzyna: 'Benzyna',
  diesel: 'Diesel',
  hybryda: 'Hybryda',
  elektryczny: 'Elektryczny',
  lpg: 'LPG',
};

export function fuelLabel(fuel: string): string {
  return FUEL_LABELS[fuel.toLowerCase()] ?? fuel;
}
