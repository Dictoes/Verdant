import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FinanceProvider } from '../../context/FinanceContext';
import { signUpUser } from '../../services/authService';
import { loadUserState, saveUserState } from '../../services/financeService';
import { GoalsDebtPage } from '../GoalsDebtPage';

describe('GoalsDebtPage Debt Payoff Simulator', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('adds debts, switches payoff order between Highest Interest and Smallest Debt, and removes debts', async () => {
    const { user } = await signUpUser({
      email: 'debt@example.com',
      password: 'Password123',
      displayName: 'Debt Tester',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, {
      displayName: 'Debt Tester',
      email: user!.email,
    });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, onboardingCompleted: true },
    });

    render(
      <FinanceProvider>
        <GoalsDebtPage />
      </FinanceProvider>,
    );

    const addBtn = await waitFor(() => document.getElementById('add-debt-open-btn')!);
    expect(screen.getByRole('tab', { name: 'Highest Interest' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Smallest Debt' })).toBeTruthy();

    // Add larger high-APR debt
    fireEvent.click(addBtn);
    fireEvent.change(document.getElementById('debt-name-input')!, {
      target: { value: 'BDO Credit Card' },
    });
    fireEvent.change(document.getElementById('debt-balance-input')!, { target: { value: '5000' } });
    fireEvent.change(document.getElementById('debt-apr-input')!, { target: { value: '28' } });
    fireEvent.change(document.getElementById('debt-min-input')!, { target: { value: '200' } });
    fireEvent.click(document.getElementById('debt-save-btn')!);

    // Add smaller low-APR debt
    fireEvent.click(document.getElementById('add-debt-open-btn')!);
    fireEvent.change(document.getElementById('debt-name-input')!, {
      target: { value: 'Student Loan' },
    });
    fireEvent.change(document.getElementById('debt-balance-input')!, { target: { value: '1200' } });
    fireEvent.change(document.getElementById('debt-apr-input')!, { target: { value: '6' } });
    fireEvent.change(document.getElementById('debt-min-input')!, { target: { value: '80' } });
    fireEvent.click(document.getElementById('debt-save-btn')!);

    // Highest Interest puts BDO Credit Card first
    expect(await screen.findByText('1. BDO Credit Card')).toBeTruthy();
    expect(screen.getByText('2. Student Loan')).toBeTruthy();

    // Smallest Debt puts Student Loan first
    fireEvent.click(screen.getByRole('tab', { name: 'Smallest Debt' }));
    expect(await screen.findByText('1. Student Loan')).toBeTruthy();
    expect(screen.getByText('2. BDO Credit Card')).toBeTruthy();

    // Remove Student Loan
    fireEvent.click(screen.getByRole('button', { name: 'Remove Student Loan' }));
    await waitFor(() => {
      expect(screen.queryByText(/Student Loan/)).toBeNull();
    });
  });
});
