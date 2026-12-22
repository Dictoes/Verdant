import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FinanceProvider, useFinance } from '../../context/FinanceContext';
import { signUpUser } from '../../services/authService';
import { loadUserState, saveUserState } from '../../services/financeService';
import { CoachPage } from '../CoachPage';

function CoachWithBalanceReadout() {
  const { state } = useFinance();
  const gcash = state.accounts.find((a) => a.bankKey === 'gcash');
  return (
    <div>
      <div data-testid="gcash-balance">{gcash ? gcash.balanceCents : 0}</div>
      <CoachPage />
    </div>
  );
}

describe('AI Coach account action execution', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('executes "add 1,500 pesos on my gcash" and updates balance with confirmation', async () => {
    const { user } = await signUpUser({
      email: 'coach@example.com',
      password: 'Password123',
      displayName: 'Coach Tester',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, {
      displayName: 'Coach Tester',
      email: user!.email,
    });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, currency: 'PHP', onboardingCompleted: true },
      accounts: [
        {
          id: 'acc-gcash',
          bankKey: 'gcash',
          institutionName: 'GCash',
          accountName: 'GCash Wallet',
          accountType: 'ewallet',
          last4: '7720',
          expiry: '12/29',
          network: 'visa',
          balanceCents: 0,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    });

    render(
      <FinanceProvider>
        <CoachWithBalanceReadout />
      </FinanceProvider>,
    );

    const input = await waitFor(() => document.getElementById('coach-page-input')!);
    fireEvent.change(input, { target: { value: 'add 1,500 pesos on my gcash' } });
    fireEvent.click(document.getElementById('coach-page-send')!);

    await waitFor(() => {
      expect(Number(screen.getByTestId('gcash-balance').textContent)).toBeGreaterThan(0);
    });
    expect(await screen.findByText(/Done\. Added/i)).toBeTruthy();
  });
});
