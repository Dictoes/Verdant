import type { CurrencyCode } from './types';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  decimals: 0 | 2;
  usdRate: number;
}

export const CURRENCY_CATALOG: Record<CurrencyCode, CurrencyMeta> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, usdRate: 1 },
  PHP: { code: 'PHP', symbol: '₱', name: 'Philippine Peso', decimals: 2, usdRate: 56 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, usdRate: 0.92 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, usdRate: 0.79 },
  CAD: { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', decimals: 2, usdRate: 1.38 },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2, usdRate: 1.52 },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0, usdRate: 152 },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimals: 2, usdRate: 1.34 },
};

export const CURRENCY_LIST: CurrencyMeta[] = Object.values(CURRENCY_CATALOG);

export interface FormatMoneyOptions {
  compact?: boolean;
  showPlus?: boolean;
  convertFromUsdBase?: boolean;
}

/**
 * Formats integer cents safely without float drift.
 * By default converts from canonical USD base cents into display currency
 * so switching USD -> PHP scales demo/base ledgers consistently.
 */
export function formatMoney(
  cents: number,
  currency: CurrencyCode = 'USD',
  opts: FormatMoneyOptions = {},
): string {
  const meta = CURRENCY_CATALOG[currency] ?? CURRENCY_CATALOG.USD;
  const shouldConvert = opts.convertFromUsdBase !== false;
  const rate = shouldConvert ? meta.usdRate : 1;
  const value = (cents / 100) * rate;
  const absVal = Math.abs(value);
  const fractionDigits = meta.decimals === 0 || opts.compact ? 0 : 2;
  const formatted = absVal.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  const sign = value < 0 ? '-' : opts.showPlus && value > 0 ? '+' : '';
  return `${sign}${meta.symbol}${formatted}`;
}

export function parseToCents(raw: string | number): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return 0;
    return Math.round(raw * 100);
  }
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}
