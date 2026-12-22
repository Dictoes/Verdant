import type { VerdantStoreState } from '../data/seedData';
import type { Transaction } from './types';

export interface GmailExpenseImport {
  occurredOn: string;
  merchant: string;
  amountCents: number;
  categoryName: string;
  accountId: string;
  dedupeFingerprint: string;
}

export function applyGmailExpenses(
  state: VerdantStoreState,
  rows: GmailExpenseImport[],
  nowIso = new Date().toISOString(),
): { state: VerdantStoreState; importedCount: number } {
  const knownFingerprints = new Set(
    [
      ...(state.transactions.map((transaction) => transaction.importHash).filter(Boolean) as string[]),
      ...(state.deletedTransactionImportHashes ?? []),
    ],
  );
  const transactions: Transaction[] = [];
  const balanceDeltas = new Map<string, number>();

  for (const row of rows) {
    if (
      !row.dedupeFingerprint ||
      knownFingerprints.has(row.dedupeFingerprint) ||
      !Number.isSafeInteger(row.amountCents) ||
      row.amountCents <= 0
    ) {
      continue;
    }
    const account = state.accounts.find((item) => item.id === row.accountId);
    const category =
      state.categories.find((item) => item.type === 'expense' && item.name === row.categoryName) ??
      state.categories.find((item) => item.type === 'expense');
    if (!account || !category) continue;

    knownFingerprints.add(row.dedupeFingerprint);
    balanceDeltas.set(account.id, (balanceDeltas.get(account.id) ?? 0) - row.amountCents);
    transactions.push({
      id: `gmail-${Date.now()}-${transactions.length}`,
      accountId: account.id,
      categoryId: category.id,
      categoryName: category.name,
      type: 'expense',
      bucket: category.bucket,
      amountCents: row.amountCents,
      merchant: row.merchant,
      occurredOn: row.occurredOn,
      isRecurring: row.categoryName === 'Subscriptions',
      source: 'gmail',
      importHash: row.dedupeFingerprint,
      status: 'Cleared',
    });
  }

  if (transactions.length === 0) return { state, importedCount: 0 };
  return {
    state: {
      ...state,
      accounts: state.accounts.map((account) => {
        const delta = balanceDeltas.get(account.id);
        return delta === undefined
          ? account
          : { ...account, balanceCents: account.balanceCents + delta, lastSyncedAt: nowIso };
      }),
      transactions: [...transactions, ...state.transactions],
    },
    importedCount: transactions.length,
  };
}
