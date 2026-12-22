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
  AED: { code: 'AED', symbol: 'AED ', name: 'UAE Dirham', decimals: 2, usdRate: 3.6725 },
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
  const fractionDigits = meta.decimals === 0 || opts.compact ? 0 : 2;
  const factor = fractionDigits === 0 ? 1 : 100;
  const rounded = Math.round(value * factor) / factor;
  const safeVal = Object.is(rounded, -0) ? 0 : rounded;
  const absVal = Math.abs(safeVal);
  const formatted = absVal.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  const sign = safeVal < 0 ? '-' : opts.showPlus && safeVal > 0 ? '+' : '';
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

/**
 * Converts a user-entered amount in any supported currency into canonical
 * USD-base integer cents so all ledgers, projections, and charts stay aligned.
 */
export function parseCurrencyToUsdBaseCents(
  raw: string | number,
  currency: CurrencyCode = 'USD',
): number {
  const meta = CURRENCY_CATALOG[currency] ?? CURRENCY_CATALOG.USD;
  let numeric: number;
  if (typeof raw === 'number') {
    numeric = raw;
  } else {
    const cleaned = raw.replace(/[^0-9.-]/g, '');
    numeric = Number.parseFloat(cleaned);
  }
  if (!Number.isFinite(numeric)) return 0;
  const nativeFactor = meta.decimals === 0 ? 1 : 100;
  const cleanNative = Math.round(numeric * nativeFactor) / nativeFactor;
  if (meta.usdRate === 1) {
    return Math.round(cleanNative * 100);
  }
  return Math.round((cleanNative / meta.usdRate) * 100 * 1e6) / 1e6;
}

/**
 * Converts integer cents in a display currency (e.g. from Quick Log parser)
 * into canonical USD-base cents without losing decimal precision on round-trip.
 */
export function convertCurrencyCentsToUsdBaseCents(
  nativeCents: number,
  currency: CurrencyCode = 'USD',
): number {
  if (!Number.isFinite(nativeCents)) return 0;
  const meta = CURRENCY_CATALOG[currency] ?? CURRENCY_CATALOG.USD;
  if (meta.usdRate === 1) return Math.round(nativeCents);
  return Math.round((nativeCents / meta.usdRate) * 1e6) / 1e6;
}

/**
 * Converts canonical USD-base integer cents to a numeric amount in the target
 * display currency, rounded to that currency's standard decimal places.
 */
export function usdBaseCentsToCurrencyAmount(
  usdCents: number,
  currency: CurrencyCode = 'USD',
): number {
  const meta = CURRENCY_CATALOG[currency] ?? CURRENCY_CATALOG.USD;
  const raw = (usdCents / 100) * meta.usdRate;
  const factor = meta.decimals === 0 ? 1 : 100;
  const result = Math.round(raw * factor) / factor;
  return result === 0 ? 0 : result;
}

const FX_CACHE_KEY = 'verdant_fx_rates_v1';
const FX_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export function applyLiveUsdRates(rates: Partial<Record<CurrencyCode, number>>): boolean {
  let updated = false;
  for (const code of Object.keys(CURRENCY_CATALOG) as CurrencyCode[]) {
    if (code === 'USD') continue;
    const rate = rates[code];
    if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
      CURRENCY_CATALOG[code].usdRate = rate;
      updated = true;
    }
  }
  return updated;
}

export async function refreshExchangeRatesIfStale(): Promise<boolean> {
  if (typeof window === 'undefined' || import.meta.env?.MODE === 'test') {
    return false;
  }

  try {
    const cachedRaw = localStorage.getItem(FX_CACHE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as {
        fetchedAt?: number;
        rates?: Partial<Record<CurrencyCode, number>>;
      };
      if (
        cached &&
        typeof cached.fetchedAt === 'number' &&
        Date.now() - cached.fetchedAt < FX_CACHE_TTL_MS &&
        cached.rates
      ) {
        return applyLiveUsdRates(cached.rates);
      }
    }
  } catch {
    // Ignore invalid FX cache and fetch fresh rates below
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      result?: string;
      rates?: Record<string, number>;
    };
    if (data?.result !== 'success' || !data.rates) return false;

    const filtered: Partial<Record<CurrencyCode, number>> = {};
    for (const code of Object.keys(CURRENCY_CATALOG) as CurrencyCode[]) {
      if (code === 'USD') continue;
      const value = data.rates[code];
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        filtered[code] = value;
      }
    }

    const applied = applyLiveUsdRates(filtered);
    if (applied) {
      try {
        localStorage.setItem(
          FX_CACHE_KEY,
          JSON.stringify({ fetchedAt: Date.now(), rates: filtered }),
        );
      } catch {
        // Ignore storage quota errors
      }
    }
    return applied;
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}
