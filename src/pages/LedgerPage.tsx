import { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { BankLogo } from '../components/BankLogos/BankLogo';

export function LedgerPage() {
  const {
    state,
    txFilterAccountId,
    setTxFilterAccountId,
    setAddTxOpen,
    setCsvImportOpen,
    formatAmt,
  } = useFinance();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');

  const filtered = state.transactions.filter((t) => {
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

  return (
    <div className="stack-md fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-subtitle tabular-num">
            {filtered.length} entr{filtered.length === 1 ? 'y' : 'ies'} matching current filters
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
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
          <option value="All">All Mirrored Banks</option>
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
        <div className="table-wrap" style={{ border: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Merchant</th>
                <th>Bank Account</th>
                <th>Category</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
