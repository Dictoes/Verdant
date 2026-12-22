import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FinanceProvider } from '../../../context/FinanceContext';
import { signUpUser } from '../../../services/authService';
import { loadUserState, saveUserState } from '../../../services/financeService';
import { AddTransactionModal } from '../../Modals/AddTransactionModal';
import { ConnectBankModal } from '../../Modals/ConnectBankModal';
import { MobileBottomNav } from '../MobileBottomNav';

describe('MobileBottomNav card deck fan', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('fans open connected bank logo cards, previews the tapped card, and opens Connect Bank from the + card', async () => {
    const { user } = await signUpUser({
      email: 'deck@example.com',
      password: 'Password123',
      displayName: 'Deck Tester',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, { displayName: 'Deck Tester', email: user!.email });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, onboardingCompleted: true },
      accounts: [
        {
          id: 'acc-bpi',
          bankKey: 'bpi',
          institutionName: 'BPI',
          accountName: 'BPI Checking',
          accountType: 'checking',
          last4: '4821',
          expiry: '12/29',
          network: 'mastercard',
          balanceCents: 100000,
          lastSyncedAt: new Date().toISOString(),
        },
        {
          id: 'acc-mari',
          bankKey: 'maribank',
          institutionName: 'MariBank',
          accountName: 'MariBank Savings',
          accountType: 'savings',
          last4: '5418',
          expiry: '12/29',
          network: 'mastercard',
          balanceCents: 200000,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    });

    render(
      <FinanceProvider>
        <MobileBottomNav />
        <AddTransactionModal />
        <ConnectBankModal />
      </FinanceProvider>,
    );

    const plusBtn = await waitFor(() => {
      const btn = document.getElementById('mobile-nav-record');
      expect(btn).not.toBeNull();
      return btn!;
    });

    await waitFor(() => {
      expect(document.querySelector('button[aria-label*="MariBank"]')).not.toBeNull();
    });

    // Initially closed
    expect(plusBtn.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('.card-deck-stage')?.classList.contains('open')).toBe(false);

    // Tap center "+" button to fan open
    fireEvent.click(plusBtn);

    expect(plusBtn.getAttribute('aria-expanded')).toBe('true');
    const stageOpen = document.querySelector('.card-deck-stage.open')!;
    expect(stageOpen).not.toBeNull();

    const bpiCard = screen.getByRole('menuitem', { name: /BPI/i });
    const mariCard = screen.getByRole('menuitem', { name: /MariBank/i });
    const addCard = screen.getByRole('menuitem', { name: /Connect another bank/i });
    expect(bpiCard.style.opacity).toBe('1');
    expect(bpiCard.style.transform).toContain('rotate(-');
    expect(mariCard.style.opacity).toBe('1');
    expect(mariCard.classList.contains('lifted')).toBe(true);
    expect(addCard.style.opacity).toBe('1');
    expect(addCard.style.transform).toContain('rotate(11');

    // Hover lifts BPI immediately with zero delay
    fireEvent.mouseEnter(bpiCard);
    expect(bpiCard.classList.contains('lifted')).toBe(true);
    expect(bpiCard.style.transform).toContain('scale(1.16)');
    expect(bpiCard.style.transitionDelay).toBe('0ms');
    expect(mariCard.classList.contains('lifted')).toBe(false);

    // Wheel scroll advances focus across the fanned deck
    fireEvent.wheel(stageOpen, { deltaY: 100 });
    expect(addCard.classList.contains('lifted')).toBe(true);

    // Tap MariBank card -> shows CardPreviewModal (NOT Record Ledger Entry)
    fireEvent.click(mariCard);
    expect(plusBtn.getAttribute('aria-expanded')).toBe('false');
    expect(await screen.findByText(/MariBank Savings · •••• 5418/)).toBeTruthy();
    expect(screen.getByText(/•••• •••• •••• 5418/)).toBeTruthy();
    expect(document.getElementById('tx-account-select')).toBeNull();

    // Tapping Record Entry inside card preview opens AddTransactionModal pre-selected to MariBank
    fireEvent.click(document.getElementById('card-preview-record-entry')!);
    const txAccountSelect = await waitFor(
      () => document.getElementById('tx-account-select') as HTMLSelectElement,
    );
    expect(txAccountSelect.value).toBe('acc-mari');
    fireEvent.click(screen.getByRole('button', { name: /Close transaction modal/i }));

    // Only the "+" card inside the deck opens Connect Bank modal
    fireEvent.click(plusBtn);
    fireEvent.click(screen.getByRole('menuitem', { name: /Connect another bank/i }));
    expect(await screen.findByText(/Connect Bank Account/i)).toBeTruthy();
  });
});
