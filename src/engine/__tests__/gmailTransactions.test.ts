import { describe, expect, it } from 'vitest';
import { createInitialSandboxState } from '../../data/seedData';
import { applyGmailExpenses } from '../gmailTransactions';

describe('applyGmailExpenses', () => {
  it('records an email charge and reduces the matched tracked balance', () => {
    const state = createInitialSandboxState();
    const result = applyGmailExpenses(
      state,
      [{
        occurredOn: '2026-12-22',
        merchant: 'Netflix',
        amountCents: 999,
        categoryName: 'Subscriptions',
        accountId: 'acc1',
        dedupeFingerprint: 'message-fingerprint',
      }],
      '2026-12-22T00:00:00.000Z',
    );

    expect(result.importedCount).toBe(1);
    expect(result.state.accounts.find((account) => account.id === 'acc1')?.balanceCents).toBe(427051);
    expect(result.state.transactions[0]).toMatchObject({
      merchant: 'Netflix',
      type: 'expense',
      amountCents: 999,
      source: 'gmail',
      importHash: 'message-fingerprint',
      isRecurring: true,
    });
  });

  it('does not apply the same email charge twice', () => {
    const state = createInitialSandboxState();
    const row = {
      occurredOn: '2026-12-22',
      merchant: 'Netflix',
      amountCents: 999,
      categoryName: 'Subscriptions',
      accountId: 'acc1',
      dedupeFingerprint: 'message-fingerprint',
    };
    const first = applyGmailExpenses(state, [row]);
    const second = applyGmailExpenses(first.state, [row]);

    expect(second.importedCount).toBe(0);
    expect(second.state.accounts.find((account) => account.id === 'acc1')?.balanceCents).toBe(427051);
    expect(second.state.transactions).toHaveLength(state.transactions.length + 1);
  });

  it('does not re-import an email charge after its transaction was permanently deleted', () => {
    const state = createInitialSandboxState();
    state.deletedTransactionImportHashes = ['deleted-message-fingerprint'];
    const originalBalance = state.accounts.find((account) => account.id === 'acc1')?.balanceCents;

    const result = applyGmailExpenses(state, [{
      occurredOn: '2026-12-22',
      merchant: 'Deleted Subscription',
      amountCents: 999,
      categoryName: 'Subscriptions',
      accountId: 'acc1',
      dedupeFingerprint: 'deleted-message-fingerprint',
    }]);

    expect(result.importedCount).toBe(0);
    expect(result.state).toBe(state);
    expect(result.state.accounts.find((account) => account.id === 'acc1')?.balanceCents).toBe(originalBalance);
  });
});
