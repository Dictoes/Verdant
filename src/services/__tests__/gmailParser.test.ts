import { describe, expect, it } from 'vitest';
import { CURRENCY_CATALOG } from '../../engine/currency';
import { canonicalUsdCents, parseExpenseEmail } from '../../../server/gmailParser';

describe('parseExpenseEmail', () => {
  it('extracts a confirmed subscription charge and payment card details', () => {
    const result = parseExpenseEmail({
      subject: 'Your Netflix subscription receipt',
      from: 'Netflix <billing@netflix.com>',
      snippet: 'Your renewal payment was charged PHP 499.00.',
      bodyText: 'Your subscription renewal payment was charged PHP 499.00 to card ending in 4821.',
      internalDate: '1797940800000',
    });

    expect(result).toMatchObject({
      merchant: 'Netflix',
      amountCents: 49900,
      currency: 'PHP',
      categoryName: 'Subscriptions',
      last4: '4821',
      confidence: 90,
    });
    expect(result?.occurredOn).toBe('2026-12-22');
    expect(canonicalUsdCents(result!.amountCents, result!.currency!)).toBe(891);
  });

  it('uses the merchant in a bank alert rather than the bank sender', () => {
    const result = parseExpenseEmail({
      subject: 'BPI transaction alert',
      from: 'BPI <alerts@bpi.example>',
      snippet: 'Your card ending in 4821 was used at Netflix for PHP 499.00.',
      bodyText: 'Your BPI card ending in 4821 was used at Netflix for PHP 499.00. Payment successful.',
      internalDate: '1797940800000',
    });

    expect(result).toMatchObject({
      merchant: 'Netflix',
      bankKey: 'bpi',
      last4: '4821',
      currency: 'PHP',
      amountCents: 49900,
    });
  });

  it('rejects an order confirmation without evidence a charge occurred', () => {
    const result = parseExpenseEmail({
      subject: 'Your order is confirmed',
      from: 'Shop <orders@shop.example>',
      snippet: 'Your order total is $49.99.',
      bodyText: 'The order is being prepared for shipment.',
      internalDate: '1797940800000',
    });

    expect(result).toBeNull();
  });

  it('does not assign a confident currency to an ambiguous dollar symbol', () => {
    const result = parseExpenseEmail({
      subject: 'Subscription payment receipt',
      from: 'Stream <billing@stream.example>',
      snippet: 'Your subscription payment was charged $9.99.',
      bodyText: 'Your card ending in 4821 was charged $9.99 for your subscription.',
      internalDate: '1797940800000',
    });

    expect(result?.currency).toBeNull();
    expect(result?.confidence).toBeLessThan(80);
  });

  it('uses the same fixed exchange rates as Verdant currency formatting', () => {
    for (const currency of ['USD', 'PHP', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'SGD'] as const) {
      expect(canonicalUsdCents(100_000, currency)).toBe(
        Math.round(100_000 / CURRENCY_CATALOG[currency].usdRate),
      );
    }
  });
});
