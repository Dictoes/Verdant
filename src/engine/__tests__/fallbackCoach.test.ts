import { describe, expect, it } from 'vitest';
import { createInitialSandboxState } from '../../data/seedData';
import { computeFinancialSnapshot, detectRecurringCharges } from '../financeEngine';
import { generateFallbackCoachReply } from '../fallbackCoach';

describe('fallbackCoach', () => {
  it('evaluates affordability prompts and attaches verified citations', () => {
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

    const reply = generateFallbackCoachReply(
      'Can I afford a $600 laptop this month?',
      snap,
      seed.debts,
      seed.receivables,
      recurring,
      'USD',
    );

    expect(reply.content).toContain('Affordability Verdict');
    expect(reply.citations.some((c) => c.label === 'Evaluated Purchase' && c.cents === 60000)).toBe(true);
  });

  it('answers bill deadline and receivables questions with exact totals', () => {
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

    const billsReply = generateFallbackCoachReply(
      'Check my upcoming bill deadlines and bank balances',
      snap,
      seed.debts,
      seed.receivables,
      recurring,
      'USD',
    );
    expect(billsReply.content).toContain('Cashflow & Bill Coverage Briefing');
    expect(billsReply.citations.some((c) => c.label === 'Liquid Cash Today')).toBe(true);

    const iouReply = generateFallbackCoachReply(
      'How much do people owe me right now?',
      snap,
      seed.debts,
      seed.receivables,
      recurring,
      'USD',
    );
    expect(iouReply.content).toContain('Marco Reyes');
    expect(iouReply.citations.some((c) => c.cents === 20200)).toBe(true);
  });

  it('answers specific account balance queries and blocks off-topic questions', () => {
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

    const gcashReply = generateFallbackCoachReply(
      'How much do I have on GCash?',
      snap,
      seed.debts,
      seed.receivables,
      recurring,
      'USD',
      {
        accounts: seed.accounts,
        transactions: seed.transactions,
        bills: seed.bills,
        goals: seed.goals,
        installments: seed.installments,
        profile: seed.profile,
      },
    );
    expect(gcashReply.content).toContain('GCash Balance');
    expect(gcashReply.content).toContain('$185.00');

    const offTopic = generateFallbackCoachReply(
      'Who won the 2022 World Cup?',
      snap,
      seed.debts,
      seed.receivables,
      recurring,
      'USD',
    );
    expect(offTopic.content).toContain('only answer questions and run actions inside your Verdant account');
  });
});
