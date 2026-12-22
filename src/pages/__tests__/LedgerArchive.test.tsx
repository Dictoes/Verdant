import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FinanceProvider } from '../../context/FinanceContext';
import { loadUserState, saveUserState, getUserStorageKey } from '../../services/financeService';
import { signUpUser } from '../../services/authService';
import type { Transaction } from '../../engine/types';
import { ArchivePage } from '../ArchivePage';
import { LedgerPage } from '../LedgerPage';

const transaction: Transaction = {
  id: 'tx-coffee',
  accountId: 'account-missing',
  categoryId: 'category-dining',
  categoryName: 'Dining Out',
  type: 'expense',
  bucket: 'wants',
  amountCents: 525,
  merchant: 'Coffee Matcha',
  occurredOn: '2026-12-22',
  isRecurring: false,
  source: 'csv',
  importHash: 'coffee-matcha-import',
  status: 'Cleared',
};

async function prepareUser(email: string, archived = false) {
  const { user } = await signUpUser({
    email,
    password: 'Password123',
    displayName: 'Ledger Tester',
    legalVersion: '2026-12-v1',
  });
  const baseState = loadUserState(user!.id, {
    displayName: 'Ledger Tester',
    email: user!.email,
  });
  const savedTransaction = archived
    ? { ...transaction, archivedAt: '2026-12-22T10:00:00.000Z' }
    : transaction;
  saveUserState(user!.id, {
    ...baseState,
    profile: { ...baseState.profile, onboardingCompleted: true },
    transactions: [savedTransaction],
  });
  return user!;
}

describe('transaction archive and deletion', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('archives a transaction on left swipe and retains it in the archive', async () => {
    const user = await prepareUser('archive-swipe@example.com');
    render(
      <FinanceProvider>
        <LedgerPage />
      </FinanceProvider>,
    );

    const swipeRow = await screen.findByRole('group', {
      name: 'Swipe left to archive Coffee Matcha, or right to delete it',
    });
    fireEvent.pointerDown(swipeRow, { clientX: 220, clientY: 20 });
    fireEvent.pointerUp(swipeRow, { clientX: 120, clientY: 20 });

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(getUserStorageKey(user.id)) ?? '{}');
      expect(saved.transactions[0].archivedAt).toBeTruthy();
    });
    expect(screen.queryByText('Coffee Matcha')).toBeNull();
  });

  it('asks before permanent deletion and keeps the transaction when No is selected', async () => {
    const user = await prepareUser('delete-confirm@example.com');
    render(
      <FinanceProvider>
        <LedgerPage />
      </FinanceProvider>,
    );

    const swipeRow = await screen.findByRole('group', {
      name: 'Swipe left to archive Coffee Matcha, or right to delete it',
    });
    fireEvent.pointerDown(swipeRow, { clientX: 120, clientY: 20 });
    fireEvent.pointerUp(swipeRow, { clientX: 220, clientY: 20 });
    expect(screen.getByText('Are you sure you want to delete this transaction permanently?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(screen.getAllByText('Coffee Matcha').length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: 'Delete Coffee Matcha permanently' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    await waitFor(() => {
      expect(screen.queryByText('Coffee Matcha')).toBeNull();
    });
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(getUserStorageKey(user.id)) ?? '{}');
      expect(saved.deletedTransactionImportHashes).toContain('coffee-matcha-import');
    });
  });

  it('restores an archived transaction to the active ledger', async () => {
    const user = await prepareUser('restore-archive@example.com', true);
    render(
      <FinanceProvider>
        <ArchivePage />
      </FinanceProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Coffee Matcha').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Restore Coffee Matcha' })[0]);
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(getUserStorageKey(user.id)) ?? '{}');
      expect(saved.transactions[0].archivedAt).toBeUndefined();
    });
    expect(screen.queryByText('Coffee Matcha')).toBeNull();
  });

  it('tracks live drag offset and plays exit animation on left swipe and snapback on right swipe', async () => {
    const user = await prepareUser('drag-preview@example.com');
    render(
      <FinanceProvider>
        <LedgerPage />
      </FinanceProvider>,
    );

    const swipeRow = await screen.findByRole('group', {
      name: 'Swipe left to archive Coffee Matcha, or right to delete it',
    });
    const content = swipeRow.querySelector('.transaction-swipe-content') as HTMLElement;
    expect(content).toBeTruthy();

    fireEvent.pointerDown(swipeRow, { clientX: 100, clientY: 20 });
    fireEvent.pointerMove(swipeRow, { clientX: 190, clientY: 20 });
    expect(swipeRow.getAttribute('data-swipe-state')).toBe('delete');
    expect(swipeRow.getAttribute('data-swipe-armed')).toBe('true');
    expect(content.style.transform).toContain('translate3d(90px');

    fireEvent.pointerUp(swipeRow, { clientX: 190, clientY: 20 });
    expect(content.style.transform).toContain('translate3d(0px');
    expect(screen.getByText('Are you sure you want to delete this transaction permanently?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'No' }));

    fireEvent.pointerDown(swipeRow, { clientX: 220, clientY: 20 });
    fireEvent.pointerMove(swipeRow, { clientX: 130, clientY: 20 });
    expect(swipeRow.getAttribute('data-swipe-state')).toBe('archive');
    expect(swipeRow.getAttribute('data-swipe-armed')).toBe('true');
    expect(content.style.transform).toContain('translate3d(-90px');

    fireEvent.pointerUp(swipeRow, { clientX: 130, clientY: 20 });
    expect(swipeRow.getAttribute('data-swipe-state')).toBe('exiting-left');

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(getUserStorageKey(user.id)) ?? '{}');
      expect(saved.transactions[0].archivedAt).toBeTruthy();
    });
  });
});
