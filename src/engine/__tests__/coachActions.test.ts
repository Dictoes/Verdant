import { describe, expect, it } from 'vitest';
import { parseCoachAction } from '../coachActions';

describe('parseCoachAction', () => {
  it('parses deposit commands with comma-separated peso amounts', () => {
    const action = parseCoachAction('add 1,500 pesos on my gcash', 'USD');
    expect(action).toBeTruthy();
    expect(action?.kind).toBe('deposit_account');
    if (action?.kind === 'deposit_account') {
      expect(action.bankKey).toBe('gcash');
      expect(action.currency).toBe('PHP');
      expect(action.originalAmount).toBe(1500);
      expect(action.amountUsdCents).toBeGreaterThan(0);
    }
  });

  it('parses set_balance, log_expense, and transfer_accounts commands', () => {
    const setBal = parseCoachAction('set my bpi balance to 12,000 pesos', 'PHP');
    expect(setBal?.kind).toBe('set_balance');
    if (setBal?.kind === 'set_balance') {
      expect(setBal.bankKey).toBe('bpi');
      expect(setBal.originalAmount).toBe(12000);
    }

    const deduct = parseCoachAction('deduct 250 pesos from my gcash', 'PHP');
    expect(deduct?.kind).toBe('log_expense');
    if (deduct?.kind === 'log_expense') {
      expect(deduct.bankKey).toBe('gcash');
      expect(deduct.originalAmount).toBe(250);
    }

    const spent = parseCoachAction('spent 350 on coffee via maribank', 'PHP');
    expect(spent?.kind).toBe('log_expense');
    if (spent?.kind === 'log_expense') {
      expect(spent.bankKey).toBe('maribank');
      expect(spent.merchant).toContain('Coffee');
    }

    const xfer = parseCoachAction('transfer 1,000 from bpi to gotyme', 'PHP');
    expect(xfer?.kind).toBe('transfer_accounts');
    if (xfer?.kind === 'transfer_accounts') {
      expect(xfer.fromBankKey).toBe('bpi');
      expect(xfer.toBankKey).toBe('gotyme');
      expect(xfer.originalAmount).toBe(1000);
    }
  });

  it('parses budgets, bills, theme, and currency commands', () => {
    const budget = parseCoachAction('set a 4,000 peso budget for food', 'PHP');
    expect(budget?.kind).toBe('set_budget');
    if (budget?.kind === 'set_budget') {
      expect(budget.categoryName).toBe('Food');
      expect(budget.originalAmount).toBe(4000);
    }

    const bill = parseCoachAction('schedule 1,500 internet bill due day 15 on bpi', 'PHP');
    expect(bill?.kind).toBe('schedule_bill');
    if (bill?.kind === 'schedule_bill') {
      expect(bill.dueDay).toBe(15);
      expect(bill.bankKey).toBe('bpi');
      expect(bill.originalAmount).toBe(1500);
    }

    const theme = parseCoachAction('switch to dark mode', 'PHP');
    expect(theme).toEqual({ kind: 'set_theme', theme: 'dark' });

    const currency = parseCoachAction('switch currency to PHP', 'USD');
    expect(currency).toEqual({ kind: 'set_currency', currency: 'PHP' });
  });

  it('returns null for questions so they route to account Q&A instead', () => {
    expect(parseCoachAction('how much is on my gcash?', 'PHP')).toBeNull();
    expect(parseCoachAction('can I afford a 1,500 peso bag?', 'PHP')).toBeNull();
    expect(parseCoachAction('what did I spend on recently', 'PHP')).toBeNull();
  });
});
