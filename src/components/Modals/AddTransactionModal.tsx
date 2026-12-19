import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { parseToCents } from '../../engine/currency';

export function AddTransactionModal() {
  const { state, addTxOpen, setAddTxOpen, addTransaction, formatAmt } = useFinance();
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [merchant, setMerchant] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [categoryName, setCategoryName] = useState('Groceries');
  const [accountId, setAccountId] = useState(() => state.accounts[0]?.id ?? 'acc1');
  const [occurredOn, setOccurredOn] = useState(
    () => `${state.activeMonth}-${String(state.dayOfMonth).padStart(2, '0')}`,
  );

  if (!addTxOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amountCents = parseToCents(amountInput);
    if (!merchant.trim() || amountCents <= 0) return;
    addTransaction({
      type,
      merchant: merchant.trim(),
      amountCents,
      categoryName: type === 'income' ? 'Salary' : categoryName,
      accountId: accountId || state.accounts[0]?.id || 'acc1',
      occurredOn,
    });
    setMerchant('');
    setAmountInput('');
    setAddTxOpen(false);
  };

  return (
    <div className="modal-overlay" onClick={() => setAddTxOpen(false)}>
      <div className="modal-box fade-in" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '0.85rem',
            marginBottom: '1rem',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--ink)' }}>
            Record Ledger Entry
          </h2>
          <button
            type="button"
            onClick={() => setAddTxOpen(false)}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close transaction modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack-sm">
          <div className="seg-tabs" style={{ alignSelf: 'stretch', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
            <button
              type="button"
              className={`seg-tab ${type === 'expense' ? 'active' : ''}`}
              onClick={() => setType('expense')}
            >
              Expense
            </button>
            <button
              type="button"
              className={`seg-tab ${type === 'income' ? 'active' : ''}`}
              onClick={() => {
                setType('income');
                setCategoryName('Salary');
              }}
            >
              Income
            </button>
          </div>

          <div>
            <label className="field-label" htmlFor="tx-merchant-input">
              Merchant / Description
            </label>
            <input
              id="tx-merchant-input"
              className="input-dark"
              required
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="e.g. Whole Foods Market"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="field-label" htmlFor="tx-amount-input">
                Amount (USD Base)
              </label>
              <input
                id="tx-amount-input"
                className="input-dark tabular-num"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="48.50"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="tx-date-input">
                Date
              </label>
              <input
                id="tx-date-input"
                className="input-dark tabular-num"
                type="date"
                required
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="field-label" htmlFor="tx-category-select">
                Category
              </label>
              <select
                id="tx-category-select"
                className="input-dark"
                value={type === 'income' ? 'Salary' : categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
              >
                {state.categories
                  .filter((c) => c.type === type)
                  .map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="tx-account-select">
                Mirrored Bank Account
              </label>
              <select
                id="tx-account-select"
                className="input-dark"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.institutionName} (•••• {a.last4}) · {formatAmt(a.balanceCents, { compact: true })}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.4rem' }}>
            <button type="button" className="btn-pill-dark" onClick={() => setAddTxOpen(false)}>
              Cancel
            </button>
            <button id="tx-submit-btn" type="submit" className="btn-pill-cta">
              Post &amp; Sync Balance
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
