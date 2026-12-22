import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  CURRENCY_CATALOG,
  CURRENCY_LIST,
  parseCurrencyToUsdBaseCents,
} from '../../engine/currency';
import type { CurrencyCode } from '../../engine/types';

export function AddTransactionModal() {
  const {
    state,
    selectedAccountId,
    addTxOpen,
    setAddTxOpen,
    setConnectBankOpen,
    addTransaction,
    formatAmt,
  } = useFinance();
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [merchant, setMerchant] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [currencyOverride, setCurrencyOverride] = useState<CurrencyCode | null>(null);
  const [categoryName, setCategoryName] = useState('Groceries');
  const [accountOverride, setAccountOverride] = useState<string | null>(null);
  const [occurredOn, setOccurredOn] = useState(
    () => `${state.activeMonth}-${String(state.dayOfMonth).padStart(2, '0')}`,
  );

  if (!addTxOpen) return null;

  const hasAccounts = state.accounts.length > 0;
  const effectiveCurrency = currencyOverride ?? state.profile.currency;
  const currencyMeta = CURRENCY_CATALOG[effectiveCurrency] ?? CURRENCY_CATALOG.USD;
  const preferredAccountId = accountOverride ?? selectedAccountId;
  const effectiveAccountId = state.accounts.some((a) => a.id === preferredAccountId)
    ? preferredAccountId
    : (state.accounts[0]?.id ?? '');

  const handleClose = () => {
    setCurrencyOverride(null);
    setAccountOverride(null);
    setAddTxOpen(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!hasAccounts || !effectiveAccountId) return;
    const amountCents = parseCurrencyToUsdBaseCents(amountInput, effectiveCurrency);
    if (!merchant.trim() || amountCents <= 0) return;
    addTransaction({
      type,
      merchant: merchant.trim(),
      amountCents,
      categoryName: type === 'income' ? 'Salary' : categoryName,
      accountId: effectiveAccountId,
      occurredOn,
    });
    setMerchant('');
    setAmountInput('');
    setCurrencyOverride(null);
    setAccountOverride(null);
    setAddTxOpen(false);
  };

  return (
    <div className="modal-overlay" onClick={handleClose}>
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
            onClick={handleClose}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close transaction modal"
          >
            <X size={16} />
          </button>
        </div>

        {!hasAccounts ? (
          <div className="empty-state-card" style={{ marginTop: '0.25rem' }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ink)' }}>
              Connect a bank or wallet first
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', maxWidth: 340 }}>
              Transactions must be linked to one of your mirrored accounts so balances stay accurate.
            </p>
            <button
              type="button"
              className="btn-pill-cta"
              onClick={() => {
                setAddTxOpen(false);
                setConnectBankOpen(true);
              }}
            >
              Connect Bank / Wallet First
            </button>
          </div>
        ) : (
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

          <div className="form-row-2">
            <div>
              <label className="field-label" htmlFor="tx-currency-select">
                Currency
              </label>
              <select
                id="tx-currency-select"
                className="input-dark"
                value={effectiveCurrency}
                onChange={(e) => setCurrencyOverride(e.target.value as CurrencyCode)}
              >
                {CURRENCY_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol}) · {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="tx-amount-input">
                Amount ({currencyMeta.code} {currencyMeta.symbol})
              </label>
              <input
                id="tx-amount-input"
                className="input-dark tabular-num"
                type="number"
                step={currencyMeta.decimals === 0 ? '1' : '0.01'}
                min={currencyMeta.decimals === 0 ? '1' : '0.01'}
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="48.50"
              />
            </div>
          </div>

          <div className="form-row-2">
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
          </div>

          <div>
            <label className="field-label" htmlFor="tx-account-select">
              Account
            </label>
            <select
              id="tx-account-select"
              className="input-dark"
              value={effectiveAccountId}
              onChange={(e) => setAccountOverride(e.target.value)}
            >
              {state.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.institutionName} (•••• {a.last4}) · {formatAmt(a.balanceCents, { compact: true })}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.4rem' }}>
            <button type="button" className="btn-pill-dark" onClick={handleClose}>
              Cancel
            </button>
            <button id="tx-submit-btn" type="submit" className="btn-pill-cta" disabled={!hasAccounts}>
              Post &amp; Sync Balance
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
