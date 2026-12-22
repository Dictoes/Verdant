import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { QuickLogBar } from '../../components/Layout/QuickLogBar';
import { PaydaySplitModal } from '../../components/Modals/PaydaySplitModal';
import { FinanceProvider } from '../../context/FinanceContext';
import { signUpUser } from '../../services/authService';
import { loadUserState, saveUserState } from '../../services/financeService';
import { AccountsForecastPage } from '../AccountsForecastPage';
import { GoalsDebtPage } from '../GoalsDebtPage';

describe('signature features integration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('splits a payday deposit across two accounts and runs affordability check without changing balances', async () => {
    const { user } = await signUpUser({
      email: 'features@example.com',
      password: 'Password123',
      displayName: 'Feature Tester',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, {
      displayName: 'Feature Tester',
      email: user!.email,
    });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, currency: 'USD', onboardingCompleted: true },
      accounts: [
        {
          id: 'acc-bpi',
          bankKey: 'bpi',
          institutionName: 'BPI',
          accountName: 'BPI Main',
          accountType: 'checking',
          last4: '1234',
          expiry: '12/29',
          network: 'visa',
          balanceCents: 100000,
          lastSyncedAt: new Date().toISOString(),
        },
        {
          id: 'acc-gcash',
          bankKey: 'gcash',
          institutionName: 'GCash',
          accountName: 'GCash Wallet',
          accountType: 'ewallet',
          last4: '5678',
          expiry: '12/29',
          network: 'mastercard',
          balanceCents: 50000,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    });

    render(
      <FinanceProvider>
        <QuickLogBar />
        <AccountsForecastPage />
        <PaydaySplitModal />
      </FinanceProvider>,
    );

    // 1. Split Payday: $1,000 split 50/50 -> BPI $1,500, GCash $1,000
    const splitBtn = await screen.findByRole('button', { name: /Split Payday/i });
    fireEvent.click(splitBtn);
    const amountInput = await screen.findByLabelText(/Paycheck Amount/i);
    fireEvent.change(amountInput, { target: { value: '1000' } });
    fireEvent.click(document.getElementById('payday-split-submit')!);

    await waitFor(() => {
      expect(screen.getByText('$1,500.00')).toBeTruthy();
      expect(screen.getByText('$1,000.00')).toBeTruthy();
    });

    // 2. Affordability check via Quick Log does not alter balances
    const quickInput = document.getElementById('quick-log-input')!;
    fireEvent.change(quickInput, { target: { value: 'afford 500 shoes' } });
    fireEvent.click(document.getElementById('quick-log-submit')!);

    expect(await screen.findByText(/Comfortable/i)).toBeTruthy();
    expect(screen.getByText(/Shoes/i)).toBeTruthy();
    expect(screen.getByText('$1,500.00')).toBeTruthy();
    expect(screen.getByText('$1,000.00')).toBeTruthy();
  });

  it('shows Subscription Radar simulated savings when toggling a detected subscription', async () => {
    const { user } = await signUpUser({
      email: 'subs@example.com',
      password: 'Password123',
      displayName: 'Sub Tester',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, {
      displayName: 'Sub Tester',
      email: user!.email,
    });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, currency: 'USD', onboardingCompleted: true },
      accounts: [
        {
          id: 'acc-1',
          bankKey: 'bpi',
          institutionName: 'BPI',
          accountName: 'BPI Main',
          accountType: 'checking',
          last4: '1111',
          expiry: '12/29',
          network: 'visa',
          balanceCents: 200000,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
      transactions: [
        {
          id: 'tx-nf-1',
          accountId: 'acc-1',
          categoryId: 'cat-subs',
          categoryName: 'Subscriptions',
          type: 'expense',
          bucket: 'wants',
          amountCents: 1500,
          merchant: 'Netflix',
          occurredOn: '2026-11-10',
          isRecurring: true,
          source: 'manual',
          status: 'Cleared',
        },
        {
          id: 'tx-nf-2',
          accountId: 'acc-1',
          categoryId: 'cat-subs',
          categoryName: 'Subscriptions',
          type: 'expense',
          bucket: 'wants',
          amountCents: 2000,
          merchant: 'Netflix',
          occurredOn: '2026-12-10',
          isRecurring: true,
          source: 'manual',
          status: 'Cleared',
        },
      ],
    });

    render(
      <FinanceProvider>
        <GoalsDebtPage />
      </FinanceProvider>,
    );

    expect(await screen.findByText('Subscription Radar')).toBeTruthy();
    expect(screen.getByText('Netflix')).toBeTruthy();
    expect(screen.getByText(/\+\$5\/mo hike/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Simulate Cancel/i }));
    expect(await screen.findByText(/Simulated savings:/i)).toBeTruthy();
    expect(screen.getByText('$240/yr')).toBeTruthy();
  });
});
