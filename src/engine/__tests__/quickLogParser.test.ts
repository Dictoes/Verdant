import { describe, expect, it } from 'vitest';
import { parseQuickLogInput } from '../quickLogParser';

describe('quickLogParser', () => {
  it('parses expense entries with merchant and category inference', () => {
    const res = parseQuickLogInput('Starbucks 6.50');
    expect(res).toEqual({
      kind: 'transaction',
      type: 'expense',
      amountCents: 650,
      merchant: 'Starbucks',
      categoryName: 'Dining Out',
      accountHint: undefined,
    });
  });

  it('parses k-suffix income and account hints', () => {
    const res = parseQuickLogInput('Salary 2.9k BPI');
    expect(res?.kind).toBe('transaction');
    if (res?.kind === 'transaction') {
      expect(res.type).toBe('income');
      expect(res.amountCents).toBe(290000);
      expect(res.accountHint).toBe('bpi');
    }
  });

  it('parses bill settlements, transfers, and lending IOUs', () => {
    expect(parseQuickLogInput('Paid Fiber Internet 79')).toEqual({
      kind: 'bill_settlement',
      amountCents: 7900,
      billHint: 'Fiber Internet',
    });

    expect(parseQuickLogInput('Transfer 150 to GCash')).toEqual({
      kind: 'transfer',
      amountCents: 15000,
      toAccountHint: 'GCash',
    });

    expect(parseQuickLogInput('Lent Alex 45')).toEqual({
      kind: 'lending',
      amountCents: 4500,
      person: 'Alex',
    });
  });

  it('extracts MariBank and GoTyme account hints and strips bank suffixes', () => {
    const mari = parseQuickLogInput('Coffee 5.50 on MariBank');
    expect(mari).toEqual({
      kind: 'transaction',
      type: 'expense',
      amountCents: 550,
      merchant: 'Coffee',
      categoryName: 'Dining Out',
      accountHint: 'maribank',
    });

    const gotyme = parseQuickLogInput('Groceries 45 via GoTyme');
    expect(gotyme).toEqual({
      kind: 'transaction',
      type: 'expense',
      amountCents: 4500,
      merchant: 'Groceries',
      categoryName: 'Groceries',
      accountHint: 'gotyme',
    });
  });

  it('parses affordability check commands', () => {
    expect(parseQuickLogInput('afford 3500 shoes')).toEqual({
      kind: 'affordability',
      amountCents: 350000,
      label: 'Shoes',
    });
    expect(parseQuickLogInput('can I afford 12k laptop?')).toEqual({
      kind: 'affordability',
      amountCents: 1200000,
      label: 'Laptop',
    });
  });
});
