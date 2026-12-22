import { ArchiveRestore, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { BankLogo } from '../components/BankLogos/BankLogo';
import { SwipeableTransactionRow } from '../components/Transactions/SwipeableTransactionRow';
import { TransactionDeleteDialog } from '../components/Transactions/TransactionDeleteDialog';
import { useFinance } from '../context/FinanceContext';
import type { Transaction } from '../engine/types';

export function ArchivePage() {
  const { state, formatAmt, restoreTransaction, deleteTransactionPermanently } = useFinance();
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);
  const archivedTransactions = state.transactions.filter((transaction) => transaction.archivedAt);

  const confirmDelete = () => {
    if (!pendingDelete) return;
    deleteTransactionPermanently(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <div className="stack-md fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Archive</h1>
          <p className="page-subtitle tabular-num">
            {archivedTransactions.length} archived transaction
            {archivedTransactions.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      <div className="surface-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap desktop-table-only" style={{ border: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Merchant</th>
                <th>Bank Account</th>
                <th>Category</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {archivedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2.2rem', color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
                    No archived transactions. Swipe a transaction left or choose Archive to move it here.
                  </td>
                </tr>
              ) : (
                archivedTransactions.map((transaction) => {
                  const account =
                    state.accounts.find((item) => item.id === transaction.accountId) ??
                    state.accounts[0];
                  return (
                    <tr key={transaction.id}>
                      <td className="tabular-num" style={{ color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                        {transaction.occurredOn}
                      </td>
                      <td style={{ fontWeight: 500, color: 'var(--ink)' }}>{transaction.merchant}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {account && (
                          <span className="tabular-num" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: 'var(--ink-secondary)' }}>
                            <BankLogo bankKey={account.bankKey} variant="mini" />
                            <span>•••• {account.last4}</span>
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="status-pill neutral">{transaction.categoryName}</span>
                      </td>
                      <td
                        className="tabular-num"
                        style={{
                          textAlign: 'right',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          color: transaction.type === 'income' ? 'var(--emerald)' : 'var(--ink)',
                        }}
                      >
                        {transaction.type === 'income'
                          ? formatAmt(transaction.amountCents, { showPlus: true })
                          : formatAmt(-transaction.amountCents)}
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.35rem' }}>
                          <button
                            type="button"
                            className="icon-circle-btn"
                            aria-label={`Restore ${transaction.merchant}`}
                            title="Restore to Transactions"
                            onClick={() => restoreTransaction(transaction.id)}
                          >
                            <ArchiveRestore size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-circle-btn"
                            aria-label={`Delete ${transaction.merchant} permanently`}
                            title="Delete permanently"
                            onClick={() => setPendingDelete(transaction)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="mobile-feed-only mobile-feed-wrap borderless">
          {archivedTransactions.length === 0 ? (
            <div className="mobile-feed-empty">
              No archived transactions. Swipe a transaction left or choose Archive to move it here.
            </div>
          ) : (
            archivedTransactions.map((transaction) => {
              const account =
                state.accounts.find((item) => item.id === transaction.accountId) ??
                state.accounts[0];
              return (
                <SwipeableTransactionRow
                  key={transaction.id}
                  ariaLabel={`Swipe left to restore ${transaction.merchant}, or right to delete it`}
                  leftLabel="Restore"
                  leftIcon={<ArchiveRestore size={18} />}
                  leftTone="restore"
                  onSwipeLeft={() => restoreTransaction(transaction.id)}
                  onSwipeRight={() => setPendingDelete(transaction)}
                >
                  <div className="mobile-feed-row">
                    <div className="mobile-feed-left">
                      <div className="mobile-feed-title">{transaction.merchant}</div>
                      <div className="mobile-feed-meta">
                        {account && (
                          <>
                            <BankLogo bankKey={account.bankKey} variant="mini" />
                            <span className="tabular-num">•••• {account.last4}</span>
                            <span>·</span>
                          </>
                        )}
                        <span className="tabular-num">{transaction.occurredOn}</span>
                      </div>
                      <div className="mobile-feed-meta">
                        <span className="status-pill neutral">{transaction.categoryName}</span>
                      </div>
                    </div>
                    <div className="mobile-feed-right">
                      <span
                        className="mobile-feed-amount tabular-num"
                        style={{
                          color: transaction.type === 'income' ? 'var(--emerald)' : 'var(--ink)',
                        }}
                      >
                        {transaction.type === 'income'
                          ? formatAmt(transaction.amountCents, { showPlus: true })
                          : formatAmt(-transaction.amountCents)}
                      </span>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          className="icon-circle-btn"
                          aria-label={`Restore ${transaction.merchant}`}
                          title="Restore to Transactions"
                          onClick={() => restoreTransaction(transaction.id)}
                        >
                          <ArchiveRestore size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-circle-btn"
                          aria-label={`Delete ${transaction.merchant} permanently`}
                          title="Delete permanently"
                          onClick={() => setPendingDelete(transaction)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </SwipeableTransactionRow>
              );
            })
          )}
        </div>
      </div>
      <TransactionDeleteDialog
        transaction={pendingDelete}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
