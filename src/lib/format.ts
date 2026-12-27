import { CurrencyUnit } from '../types/filing';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatMoney(
  lakhs: number | null | undefined,
  unit: CurrencyUnit = 'lakhs',
  options?: { signed?: boolean; compact?: boolean }
): string {
  if (lakhs === null || lakhs === undefined || Number.isNaN(lakhs)) {
    return 'Not reported';
  }
  const abs = Math.abs(lakhs);
  const sign = lakhs < 0 ? '−' : options?.signed && lakhs > 0 ? '+' : '';

  if (unit === 'crores') {
    const cr = abs / 100;
    const formatted = cr.toLocaleString('en-IN', {
      minimumFractionDigits: cr < 10 ? 2 : 2,
      maximumFractionDigits: 2,
    });
    return `${sign}₹${formatted}${options?.compact ? ' Cr' : ' Cr'}`;
  }

  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: options?.compact && abs >= 100 ? 0 : 1,
    maximumFractionDigits: options?.compact && abs >= 100 ? 1 : 2,
  });
  return `${sign}₹${formatted} L`;
}

export function formatMoneyPlain(
  lakhs: number | null | undefined,
  unit: CurrencyUnit = 'lakhs'
): string {
  if (lakhs === null || lakhs === undefined || Number.isNaN(lakhs)) {
    return '—';
  }
  const abs = Math.abs(lakhs);
  const sign = lakhs < 0 ? '−' : '';
  if (unit === 'crores') {
    return `${sign}₹${(abs / 100).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} Cr`;
  }
  return `${sign}₹${abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} L`;
}

export function formatPct(val: number | null | undefined, signed = false): string {
  if (val === null || val === undefined || Number.isNaN(val)) {
    return '—';
  }
  const sign = val < 0 ? '−' : signed && val > 0 ? '+' : '';
  return `${sign}${Math.abs(val).toFixed(1)}%`;
}

export function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return 'Undated';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return iso;
  return `${day} ${MONTHS_SHORT[month - 1]} ${year}`;
}

export function formatShortFy(fy: string): string {
  const match = fy.match(/(\d{4})\s*[-–]\s*(\d{2,4})/);
  if (!match) return fy;
  const y2 = match[2].length === 4 ? match[2].slice(2) : match[2];
  return `FY${match[1].slice(2)}–${y2}`;
}
