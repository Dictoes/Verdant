import { describe, expect, it } from 'vitest';
import {
  autoCategorizeMerchant,
  autoDetectCsvMapping,
  computeImportHash,
  normalizeCsvRows,
  normalizeDateString,
  parseCsvText,
  SAMPLE_BANK_CSV,
} from '../csvParser';

describe('csvParser', () => {
  it('parses RFC-4180 CSV with quoted commas and escaped quotes', () => {
    const csv = `Date,Description,Amount\n2026-12-14,"Whole Foods, Inc. ""Central""",-84.20\n2026-12-11,Payroll Deposit,2900.00`;
    const parsed = parseCsvText(csv);

    expect(parsed.headers).toEqual(['Date', 'Description', 'Amount']);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0][1]).toBe('Whole Foods, Inc. "Central"');
  });

  it('normalizes dates, auto-categorizes merchants, and detects duplicates via hash', () => {
    expect(normalizeDateString('12/14/2026')).toBe('2026-12-14');
    expect(normalizeDateString('2026-12-08')).toBe('2026-12-08');

    expect(autoCategorizeMerchant('Trader Joes #45', 'expense').categoryName).toBe('Groceries');
    expect(autoCategorizeMerchant('Blue Bottle Coffee', 'expense').categoryName).toBe('Dining Out');

    const parsed = parseCsvText(SAMPLE_BANK_CSV);
    const mapping = autoDetectCsvMapping(parsed.headers);
    const netflixHash = computeImportHash('2026-12-08', 'Netflix Premium', 2299, 'expense');
    const normalized = normalizeCsvRows(parsed, mapping, new Set([netflixHash]));

    const netflixRow = normalized.find((r) => r.merchant === 'Netflix Premium');
    expect(netflixRow?.isDuplicate).toBe(true);
    expect(normalized.filter((r) => r.valid && !r.isDuplicate)).toHaveLength(3);
  });

  it('handles separate debit and credit columns cleanly', () => {
    const csv = `Posted Date,Payee,Debit,Credit\n2026-12-10,Coffee Shop,12.50,\n2026-12-15,Client Retainer,,1500.00`;
    const parsed = parseCsvText(csv);
    const mapping = autoDetectCsvMapping(parsed.headers);
    const rows = normalizeCsvRows(parsed, mapping, new Set());

    expect(rows[0].type).toBe('expense');
    expect(rows[0].amountCents).toBe(1250);
    expect(rows[1].type).toBe('income');
    expect(rows[1].amountCents).toBe(150000);
  });
});
