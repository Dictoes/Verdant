import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  CURRENCY_CATALOG,
  CURRENCY_LIST,
  parseCurrencyToUsdBaseCents,
} from '../../engine/currency';
import type { CurrencyCode } from '../../engine/types';

export function ScheduleBillModal() {
  const {
    state,
    scheduleBillOpen,
    setScheduleBillOpen,
    setConnectBankOpen,
    addMonthlyBill,
    formatAmt,
  } = useFinance();
  const [name, setName] = useState('');
  const [amountInput, setAmountInput] = useState('75.00');
  const [currencyOverride, setCurrencyOverride] = useState<CurrencyCode | null>(null);
  const [dueDay, setDueDay] = useState('17');
  const [accountId, setAccountId] = useState(() => state.accounts[0]?.id ?? '');
  const [remindDaysBefore, setRemindDaysBefore] = useState('3');
  const [categoryName, setCategoryName] = useState('Utilities & Bills');

  if (!scheduleBillOpen) return null;

  const hasAccounts = state.accounts.length > 0;
  const effectiveCurrency = currencyOverride ?? state.profile.currency;
  const currencyMeta = CURRENCY_CATALOG[effectiveCurrency] ?? CURRENCY_CATALOG.USD;
  const effectiveAccountId = state.accounts.some((a) => a.id === accountId)
    ? accountId
    : (state.accounts[0]?.id ?? '');

  const handleClose = () => {
    setCurrencyOverride(null);
    setScheduleBillOpen(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!hasAccounts || !effectiveAccountId) return;
    const amountCents = parseCurrencyToUsdBaseCents(amountInput, effectiveCurrency);
    if (!name.trim() || amountCents <= 0) return;
    addMonthlyBill({
      name: name.trim(),
      amountCents,
      dueDay: Number.parseInt(dueDay, 10) || 17,
      accountId: effectiveAccountId,
      remindDaysBefore: Number.parseInt(remindDaysBefore, 10) || 3,
      categoryName,
    });
    setName('');
    setAmountInput('75.00');
    setDueDay('17');
    setCurrencyOverride(null);
    setScheduleBillOpen(false);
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
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--ink)' }}>
              Schedule Monthly Bill Deadline
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Monitored automatically against your linked bank balance.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close schedule bill modal"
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
              Bills need a source account so Verdant can monitor coverage and warn you about shortfalls.
            </p>
            <button
              type="button"
              className="btn-pill-cta"
              onClick={() => {
                setScheduleBillOpen(false);
                setConnectBankOpen(true);
              }}
            >
              Connect Bank / Wallet First
            </button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="stack-sm">
          <div>
            <label className="field-label" htmlFor="bill-name-input">
              Bill / Payee Name
            </label>
            <input
              id="bill-name-input"
              className="input-dark"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Meralco Electric / Condo HOA"
            />
          </div>

          <div className="form-row-2">
            <div>
              <label className="field-label" htmlFor="bill-currency-select">
                Currency
              </label>
              <select
                id="bill-currency-select"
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
              <label className="field-label" htmlFor="bill-amount-input">
                Amount ({currencyMeta.code} {currencyMeta.symbol})
              </label>
              <input
                id="bill-amount-input"
                className="input-dark tabular-num"
                type="number"
                step={currencyMeta.decimals === 0 ? '1' : '0.01'}
                min={currencyMeta.decimals === 0 ? '1' : '0.01'}
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="field-label" htmlFor="bill-dueday-input">
                Due Day (Today = {state.dayOfMonth})
              </label>
              <input
                id="bill-dueday-input"
                className="input-dark tabular-num"
                type="number"
                min="1"
                max="31"
                required
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="bill-remind-select">
                Notify Me
              </label>
              <select
                id="bill-remind-select"
                className="input-dark"
                value={remindDaysBefore}
                onChange={(e) => setRemindDaysBefore(e.target.value)}
              >
                <option value="1">1 day before due</option>
                <option value="3">3 days before due</option>
                <option value="5">5 days before due</option>
                <option value="7">7 days before due</option>
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="field-label" htmlFor="bill-account-select">
                Pay From Bank
              </label>
              <select
                id="bill-account-select"
                className="input-dark"
                value={effectiveAccountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.institutionName} (•••• {a.last4}) · {formatAmt(a.balanceCents, { compact: true })}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="bill-category-select">
                Category
              </label>
              <select
                id="bill-category-select"
                className="input-dark"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
              >
                <option value="Utilities & Bills">Utilities &amp; Bills</option>
                <option value="Housing">Housing</option>
                <option value="Subscriptions">Subscriptions</option>
                <option value="Transportation">Transportation</option>
                <option value="Debt Payment">Debt Payment</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.4rem' }}>
            <button
              type="button"
              className="btn-pill-dark"
              onClick={handleClose}
            >
              Cancel
            </button>
            <button id="bill-submit-btn" type="submit" className="btn-pill-cta" disabled={!hasAccounts}>
              Save &amp; Enable Alerts
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
