import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { checkCoachRateLimit } from '../../../server/coachRateLimit';
import { ErrorBoundary } from '../../components/Layout/ErrorBoundary';
import { createInitialSandboxState } from '../../data/seedData';
import { parseCurrencyToUsdBaseCents } from '../../engine/currency';
import { computeFinancialSnapshot } from '../../engine/financeEngine';
import { exportMonthlySummaryReport, exportTransactionsCsv } from '../financeService';

function ExplodingChild(): null {
  throw new Error('Test render crash');
}

describe('production readiness helpers', () => {
  it('generates a clean monthly summary report with no em dashes', () => {
    const state = createInitialSandboxState();
    const snapshot = computeFinancialSnapshot({
      month: state.activeMonth,
      dayOfMonth: state.dayOfMonth,
      daysInMonth: state.daysInMonth,
      accounts: state.accounts,
      transactions: state.transactions,
      budgets: state.budgets,
      bills: state.bills,
      installments: state.installments,
      expectedIncome: state.expectedIncome,
      receivables: state.receivables,
      goals: state.goals,
      debts: state.debts,
      dismissedAlertIds: state.dismissedAlertIds,
      monthlyIncomeFallbackCents: state.profile.monthlyIncomeCents,
    });

    const report = exportMonthlySummaryReport(state, snapshot);
    expect(report).toContain(`Verdant Finance Monthly Summary (${state.activeMonth})`);
    expect(report).toContain('ACCOUNTS');
    expect(report).toContain('BUDGETS');
    expect(report).toContain('BILLS');
    expect(report).toContain('DEBTS');
    expect(report).not.toContain('\u2014');
  });

  it('enforces both per-minute burst limit and daily AI coach quota per user', () => {
    const burstKey = `burst-user-${Date.now()}`;
    expect(checkCoachRateLimit(burstKey, 2, 60_000, 25).allowed).toBe(true);
    expect(checkCoachRateLimit(burstKey, 2, 60_000, 25).allowed).toBe(true);
    const burstBlocked = checkCoachRateLimit(burstKey, 2, 60_000, 25);
    expect(burstBlocked.allowed).toBe(false);
    expect(burstBlocked.reason).toBe('burst');
    expect(burstBlocked.retryAfterSec).toBeGreaterThan(0);

    const dailyKey = `daily-user-${Date.now()}`;
    expect(checkCoachRateLimit(dailyKey, 10, 60_000, 2).quota.remaining).toBe(1);
    expect(checkCoachRateLimit(dailyKey, 10, 60_000, 2).quota.remaining).toBe(0);
    const dailyBlocked = checkCoachRateLimit(dailyKey, 10, 60_000, 2);
    expect(dailyBlocked.allowed).toBe(false);
    expect(dailyBlocked.reason).toBe('daily');
    expect(dailyBlocked.quota.remaining).toBe(0);
  });

  it('exports CSV transactions converted into the active display currency', () => {
    const csv = exportTransactionsCsv(
      [
        {
          id: 'tx-php',
          accountId: 'acc-1',
          categoryId: 'cat-dining',
          categoryName: 'Dining Out',
          type: 'expense',
          bucket: 'wants',
          amountCents: parseCurrencyToUsdBaseCents('250.00', 'PHP'),
          merchant: 'Coffee Shop',
          occurredOn: '2026-12-22',
          isRecurring: false,
          source: 'manual',
          status: 'Cleared',
        },
      ],
      'PHP',
    );
    expect(csv).toContain('Amount(PHP)');
    expect(csv).toContain('-250.00');
  });

  it('catches UI crashes inside ErrorBoundary and offers recovery', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      render(
        <ErrorBoundary>
          <ExplodingChild />
        </ErrorBoundary>,
      );
      expect(screen.getByText('Something went wrong')).toBeTruthy();
      expect(screen.getByRole('button', { name: /Reload Workspace/i })).toBeTruthy();
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
