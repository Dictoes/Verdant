import { describe, expect, it } from 'vitest';
import { createInitialSandboxState } from '../../data/seedData';
import {
  buildActionPlan,
  computeFinancialSnapshot,
  detectRecurringCharges,
  evaluateAffordability,
  evaluateBillNotifications,
  generateDeterministicInsights,
  simulateDebtPayoff,
} from '../financeEngine';

describe('financeEngine', () => {
  it('computes accurate integer-cent cashflow, liquid cash, and safe-to-spend', () => {
    const seed = createInitialSandboxState();
    const snap = computeFinancialSnapshot({
      month: seed.activeMonth,
      dayOfMonth: seed.dayOfMonth,
      daysInMonth: seed.daysInMonth,
      accounts: seed.accounts,
      transactions: seed.transactions,
      budgets: seed.budgets,
      bills: seed.bills,
      installments: seed.installments,
      expectedIncome: seed.expectedIncome,
      receivables: seed.receivables,
      goals: seed.goals,
      debts: seed.debts,
    });

    // BPI 4280.50 + GCash 185.00 + Maya 10250.00 = 14715.50
    expect(snap.liquidCashCents).toBe(1471550);
    // Dec income = 2900 + 2900 = 5800
    expect(snap.incomeCents).toBe(580000);
    expect(snap.expenseCents).toBeGreaterThan(200000);
    expect(snap.netCashFlowCents).toBe(snap.incomeCents - snap.expenseCents);
    expect(snap.emergencyRunwayMonths).toBeGreaterThan(3);
  });

  it('detects overdue bills, due-soon reminders, and low-balance funding gaps', () => {
    const seed = createInitialSandboxState();
    const alerts = evaluateBillNotifications(seed.bills, seed.accounts, '2026-12', 16);

    expect(alerts.some((a) => a.alertType === 'overdue' && a.billId === 'b1')).toBe(true);
    expect(alerts.some((a) => a.alertType === 'due_soon' && a.billId === 'b2')).toBe(true);
    expect(alerts.some((a) => a.alertType === 'funding_gap' && a.accountId === 'acc2')).toBe(true);
  });

  it('detects recurring charges and subscription price hikes across months', () => {
    const seed = createInitialSandboxState();
    const recurring = detectRecurringCharges(seed.transactions);

    const netflix = recurring.find((r) => r.merchantKey.includes('netflix'));
    expect(netflix).toBeDefined();
    expect(netflix?.latestAmountCents).toBe(2299);
    expect(netflix?.previousAmountCents).toBe(1899);
    expect(netflix?.priceChangeCents).toBe(400);
    expect(netflix?.annualizedCents).toBe(2299 * 12);
  });

  it('evaluates affordability deterministically based on safe-to-spend buffer', () => {
    const seed = createInitialSandboxState();
    const snap = computeFinancialSnapshot({
      month: seed.activeMonth,
      dayOfMonth: seed.dayOfMonth,
      daysInMonth: seed.daysInMonth,
      accounts: seed.accounts,
      transactions: seed.transactions,
      budgets: seed.budgets,
      bills: seed.bills,
      installments: seed.installments,
      expectedIncome: seed.expectedIncome,
      receivables: seed.receivables,
      goals: seed.goals,
      debts: seed.debts,
    });

    const small = evaluateAffordability(snap, 20000, 'Headphones');
    expect(small.verdict).toBe('comfortable');

    const huge = evaluateAffordability(snap, 500000, 'Vacation');
    expect(huge.verdict).toBe('not_recommended');
    expect(huge.remainingBufferCents).toBeLessThan(0);
  });

  it('guarantees Avalanche pays less or equal interest than Snowball and faster than minimums', () => {
    const seed = createInitialSandboxState();
    const minOnly = simulateDebtPayoff(seed.debts, 0, 'avalanche');
    const avalanche = simulateDebtPayoff(seed.debts, 25000, 'avalanche');
    const snowball = simulateDebtPayoff(seed.debts, 25000, 'snowball');

    expect(avalanche.totalInterestCents).toBeLessThanOrEqual(snowball.totalInterestCents);
    expect(avalanche.totalInterestCents).toBeLessThan(minOnly.totalInterestCents);
    expect(avalanche.months).toBeLessThan(minOnly.months);
    expect(avalanche.priorityOrder[0].aprBps).toBe(2199);
    expect(snowball.priorityOrder[0].balanceCents).toBe(115000);
  });

  it('generates prioritized insights and budget builder action plans', () => {
    const seed = createInitialSandboxState();
    const snap = computeFinancialSnapshot({
      month: seed.activeMonth,
      dayOfMonth: seed.dayOfMonth,
      daysInMonth: seed.daysInMonth,
      accounts: seed.accounts,
      transactions: seed.transactions,
      budgets: seed.budgets,
      bills: seed.bills,
      installments: seed.installments,
      expectedIncome: seed.expectedIncome,
      receivables: seed.receivables,
      goals: seed.goals,
      debts: seed.debts,
    });
    const recurring = detectRecurringCharges(seed.transactions);
    const insights = generateDeterministicInsights(snap, recurring, seed.debts);
    expect(insights.length).toBeGreaterThanOrEqual(3);

    const budgetPlan = buildActionPlan('budget_builder', snap, seed.debts);
    expect(budgetPlan.proposedBudgets?.length).toBeGreaterThan(0);
  });
});
