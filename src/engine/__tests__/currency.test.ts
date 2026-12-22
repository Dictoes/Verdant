import { describe, expect, it } from 'vitest';
import {
  convertCurrencyCentsToUsdBaseCents,
  formatMoney,
  parseCurrencyToUsdBaseCents,
  usdBaseCentsToCurrencyAmount,
} from '../currency';

describe('currency conversion helpers', () => {
  it('converts user-entered PHP amounts into canonical USD base cents and back', () => {
    const usdBase = parseCurrencyToUsdBaseCents('5600', 'PHP');
    expect(usdBase).toBe(10000);
    expect(usdBaseCentsToCurrencyAmount(usdBase, 'PHP')).toBe(5600);
    expect(formatMoney(usdBase, 'PHP')).toBe('₱5,600.00');
  });

  it('preserves exact PHP decimal amounts without rounding drift', () => {
    for (const amount of ['250.00', '1000.00', '1500.00', '249.99']) {
      const usdBase = parseCurrencyToUsdBaseCents(amount, 'PHP');
      expect(usdBaseCentsToCurrencyAmount(usdBase, 'PHP')).toBe(Number(amount));
      const expectedFormatted = `₱${Number(amount).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
      expect(formatMoney(usdBase, 'PHP')).toBe(expectedFormatted);
    }

    const fromQuickLog = convertCurrencyCentsToUsdBaseCents(25000, 'PHP');
    expect(formatMoney(fromQuickLog, 'PHP')).toBe('₱250.00');
  });

  it('converts JPY (zero-decimal) and SGD round-trip accurately', () => {
    const jpyUsd = parseCurrencyToUsdBaseCents(15200, 'JPY');
    expect(jpyUsd).toBe(10000);
    expect(usdBaseCentsToCurrencyAmount(jpyUsd, 'JPY')).toBe(15200);
    expect(formatMoney(jpyUsd, 'JPY')).toBe('¥15,200');

    const sgdUsd = parseCurrencyToUsdBaseCents('134.00', 'SGD');
    expect(sgdUsd).toBe(10000);
    expect(usdBaseCentsToCurrencyAmount(sgdUsd, 'SGD')).toBe(134);

    const aedUsd = parseCurrencyToUsdBaseCents('500.00', 'AED');
    expect(usdBaseCentsToCurrencyAmount(aedUsd, 'AED')).toBe(500);
    expect(formatMoney(aedUsd, 'AED')).toBe('AED 500.00');
    expect(formatMoney(10000, 'AED')).toBe('AED 367.25');
  });

  it('preserves USD values directly without scaling', () => {
    expect(parseCurrencyToUsdBaseCents('1250.50', 'USD')).toBe(125050);
    expect(usdBaseCentsToCurrencyAmount(125050, 'USD')).toBe(1250.5);
  });
});
