import { Archive, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { BankLogo } from '../components/BankLogos/BankLogo';
import { SwipeableTransactionRow } from '../components/Transactions/SwipeableTransactionRow';
import { TransactionDeleteDialog } from '../components/Transactions/TransactionDeleteDialog';
import { useFinance } from '../context/FinanceContext';
import type { Transaction } from '../engine/types';

function TransactionActionButtons({
  transaction,
  onArchive,
  onDelete,
}: {
  transaction: Transaction;
  onArchive: () => void;
  onDelete: () => void;
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.35rem' }}>
      <button
        type="button"
        className="icon-circle-btn"
        aria-label={`Archive ${transaction.merchant}`}
        title="Move to Archive"
        onClick={onArchive}
      >
        <Archive size={15} />
      </button>
      <button
        type="button"
        className="icon-circle-btn"
        aria-label={`Delete ${transaction.merchant} permanently`}
        title="Delete permanently"
        onClick={onDelete}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export function LedgerPage() {
  const {
    state,
    txFilterAccountId,
    setTxFilterAccountId,
    setAddTxOpen,
    setCsvImportOpen,
    formatAmt,
    archiveTransaction,
    deleteTransactionPermanently,
  } = useFinance();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);
  const activeTransactions = state.transactions.filter((transaction) => !transaction.archivedAt);

  const filtered = activeTransactions.filter((t) => {
    const matchAcc = txFilterAccountId === 'All' || t.accountId === txFilterAccountId;
    const matchCat = categoryFilter === 'All' || t.categoryName === categoryFilter;
    const matchType = typeFilter === 'all' || t.type === typeFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      t.merchant.toLowerCase().includes(q) ||
      t.categoryName.toLowerCase().includes(q);
    return matchAcc && matchCat && matchType && matchQ;
  });

  const confirmDelete = () => {
    if (!pendingDelete) return;
    deleteTransactionPermanently(pendingDelete.id);
    setPendingDelete(null);
  };

  const emptyMessage =
    activeTransactions.length === 0
      ? 'No transactions yet. Add an account, use Quick Log, or import a CSV statement.'
      : 'No transactions match your current search or filter.';

  return (
    <div className="stack-md fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-subtitle tabular-num">
            {filtered.length} entr{filtered.length === 1 ? 'y' : 'ies'} matching current filters
          </p>
        </div>

        <div className="page-header-actions">
          <button
            id="open-csv-wizard-btn"
            type="button"
            className="btn-pill-dark"
            onClick={() => setCsvImportOpen(true)}
          >
            Import CSV Statement
          </button>
          <button
            id="ledger-add-tx-btn"
            type="button"
            className="btn-pill-cta"
            onClick={() => setAddTxOpen(true)}
          >
            + Record Entry
          </button>
        </div>
      </div>

      <div
        className="surface-card"
        style={{
          padding: '0.9rem 1rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.65rem',
          alignItems: 'center',
        }}
      >
        <div className="seg-tabs" role="tablist" aria-label="Filter by transaction type">
          <button
            id="ledger-filter-all"
            type="button"
            className={`seg-tab ${typeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setTypeFilter('all')}
          >
            All
          </button>
          <button
            id="ledger-filter-expense"
            type="button"
            className={`seg-tab ${typeFilter === 'expense' ? 'active' : ''}`}
            onClick={() => setTypeFilter('expense')}
          >
            Expenses
          </button>
          <button
            id="ledger-filter-income"
            type="button"
            className={`seg-tab ${typeFilter === 'income' ? 'active' : ''}`}
            onClick={() => setTypeFilter('income')}
          >
            Income
          </button>
        </div>

        <input
          id="ledger-search-input"
          type="text"
          className="input-dark"
          style={{ flex: '1 1 200px' }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search merchant or category..."
        />

        <select
          id="ledger-account-filter"
          className="input-dark"
          style={{ width: 'auto', minWidth: 175 }}
          value={txFilterAccountId}
          onChange={(e) => setTxFilterAccountId(e.target.value)}
        >
          <option value="All">All Accounts</option>
          {state.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.institutionName} (•••• {a.last4})
            </option>
          ))}
        </select>

        <select
          id="ledger-category-filter"
          className="input-dark"
          style={{ width: 'auto', minWidth: 165 }}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="All">All Categories</option>
          {state.categories.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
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
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2.2rem', color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const acc = state.accounts.find((a) => a.id === t.accountId) ?? state.accounts[0];
                  return (
                    <tr key={t.id}>
                      <td className="tabular-num" style={{ color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                        {t.occurredOn}
                      </td>
                      <td style={{ fontWeight: 500, color: 'var(--ink)' }}>{t.merchant}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {acc && (
                          <span
                            className="tabular-num"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              color: 'var(--ink-secondary)',
                            }}
                          >
                            <BankLogo bankKey={acc.bankKey} variant="mini" />
                            <span>•••• {acc.last4}</span>
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="status-pill neutral">{t.categoryName}</span>
                      </td>
                      <td>
                        <span className="status-pill positive">{t.status}</span>
                      </td>
                      <td
                        className="tabular-num"
                        style={{
                          textAlign: 'right',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          color: t.type === 'income' ? 'var(--emerald)' : 'var(--ink)',
                        }}
                      >
                        {t.type === 'income'
                          ? formatAmt(t.amountCents, { showPlus: true })
                          : formatAmt(-t.amountCents)}
                      </td>
                      <td>
                        <TransactionActionButtons
                          transaction={t}
                          onArchive={() => archiveTransaction(t.id)}
                          onDelete={() => setPendingDelete(t)}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="mobile-feed-only mobile-feed-wrap borderless">
          {filtered.length === 0 ? (
            <div className="mobile-feed-empty">{emptyMessage}</div>
          ) : (
            filtered.map((t) => {
              const acc = state.accounts.find((a) => a.id === t.accountId) ?? state.accounts[0];
              return (
                <SwipeableTransactionRow
                  key={t.id}
                  ariaLabel={`Swipe left to archive ${t.merchant}, or right to delete it`}
                  onSwipeLeft={() => archiveTransaction(t.id)}
                  onSwipeRight={() => setPendingDelete(t)}
                >
                  <div className="mobile-feed-row">
                    <div className="mobile-feed-left">
                      <div className="mobile-feed-title">{t.merchant}</div>
                      <div className="mobile-feed-meta">
                        {acc && (
                          <>
                            <BankLogo bankKey={acc.bankKey} variant="mini" />
                            <span className="tabular-num">•••• {acc.last4}</span>
                            <span>·</span>
                          </>
                        )}
                        <span className="tabular-num">{t.occurredOn}</span>
                      </div>
                      <div className="mobile-feed-meta">
                        <span className="status-pill neutral">{t.categoryName}</span>
                      </div>
                    </div>
                    <div className="mobile-feed-right">
                      <span
                        className="mobile-feed-amount tabular-num"
                        style={{ color: t.type === 'income' ? 'var(--emerald)' : 'var(--ink)' }}
                      >
                        {t.type === 'income'
                          ? formatAmt(t.amountCents, { showPlus: true })
                          : formatAmt(-t.amountCents)}
                      </span>
                      <span className="mobile-feed-sub">{t.status}</span>
                      <TransactionActionButtons
                        transaction={t}
                        onArchive={() => archiveTransaction(t.id)}
                        onDelete={() => setPendingDelete(t)}
                      />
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
