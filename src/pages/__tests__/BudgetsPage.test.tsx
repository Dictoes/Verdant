import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FinanceProvider } from '../../context/FinanceContext';
import { parseCurrencyToUsdBaseCents } from '../../engine/currency';
import { signUpUser } from '../../services/authService';
import { loadUserState, saveUserState } from '../../services/financeService';
import { BudgetsPage } from '../BudgetsPage';

describe('BudgetsPage monthly income requirement', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('requires user-entered monthly income before calculating budget allocations', async () => {
    const { user } = await signUpUser({
      email: 'budgets-tester@example.com',
      password: 'Password123',
      displayName: 'Budget Tester',
      legalVersion: '2026-12-v1',
    });

    const baseState = loadUserState(user!.id, {
      displayName: 'Budget Tester',
      email: user!.email,
      currency: 'PHP',
    });

    const php1000UsdCents = parseCurrencyToUsdBaseCents('1000', 'PHP');
    saveUserState(user!.id, {
      ...baseState,
      profile: {
        ...baseState.profile,
        currency: 'PHP',
        monthlyIncomeCents: 0,
      },
      transactions: [
        {
          id: 'tx-deposit-1000',
          accountId: 'acc-1',
          categoryId: 'cat-salary',
          categoryName: 'Income',
          type: 'income',
          bucket: 'income',
          amountCents: php1000UsdCents,
          merchant: 'Initial Deposit',
          occurredOn: `${baseState.activeMonth}-01`,
          isRecurring: false,
          source: 'manual',
          status: 'Cleared',
        },
      ],
    });

    render(
      <FinanceProvider>
        <BudgetsPage />
      </FinanceProvider>,
    );

    expect(await screen.findByText(/Set your monthly income first/i)).toBeTruthy();
    expect(screen.queryByText(/Based on ₱1,000/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Add Budget/i })).toBeNull();

    const incomeInput = screen.getByLabelText(/Monthly Income/i);
    fireEvent.change(incomeInput, { target: { value: '35000' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Monthly Income/i }));

    expect(await screen.findByText(/Based on ₱35,000\.00 monthly income/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Add Budget/i })).toBeTruthy();
    expect(screen.getByText(/Essentials \(0% · Target 50%\)/i)).toBeTruthy();
  });
});
