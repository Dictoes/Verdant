import { Split, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  CURRENCY_CATALOG,
  CURRENCY_LIST,
  formatMoney,
  parseCurrencyToUsdBaseCents,
} from '../../engine/currency';
import type { CurrencyCode, VirtualAccount } from '../../engine/types';
import { BankEmblem } from '../BankLogos/BankLogo';

interface PaydaySplitFormProps {
  accounts: VirtualAccount[];
  initialCurrency: CurrencyCode;
  onConfirm: (input: {
    label: string;
    currency: CurrencyCode;
    allocations: Array<{ accountId: string; amountUsdCents: number }>;
  }) => void;
  onClose: () => void;
}

function buildEqualPercents(accounts: VirtualAccount[]): Record<string, number> {
  const map: Record<string, number> = {};
  if (accounts.length === 0) return map;
  const base = Math.floor(100 / accounts.length);
  let remainder = 100 - base * accounts.length;
  for (const acc of accounts) {
    map[acc.id] = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
  }
  return map;
}

function PaydaySplitForm({
  accounts,
  initialCurrency,
  onConfirm,
  onClose,
}: PaydaySplitFormProps) {
  const [label, setLabel] = useState('Salary');
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [amountInput, setAmountInput] = useState('');
  const [percents, setPercents] = useState<Record<string, number>>(() =>
    buildEqualPercents(accounts),
  );

  const meta = CURRENCY_CATALOG[currency] ?? CURRENCY_CATALOG.USD;
  const totalUsdCents = parseCurrencyToUsdBaseCents(amountInput, currency);
  const totalPct = accounts.reduce((sum, a) => sum + (percents[a.id] ?? 0), 0);
  const isBalanced = totalPct === 100;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (totalUsdCents <= 0 || !isBalanced) return;

    let allocatedSum = 0;
    const allocations = accounts.map((acc, idx) => {
      const pct = percents[acc.id] ?? 0;
      const isLast = idx === accounts.length - 1;
      const amountUsdCents = isLast
        ? Math.max(0, totalUsdCents - allocatedSum)
        : (totalUsdCents * pct) / 100;
      allocatedSum += amountUsdCents;
      return { accountId: acc.id, amountUsdCents };
    });

    onConfirm({
      label: label.trim() || 'Payday',
      currency,
      allocations,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="stack-sm">
      <div className="form-row-2">
        <div>
          <label className="field-label" htmlFor="payday-label-input">
            Deposit Label
          </label>
          <input
            id="payday-label-input"
            className="input-dark"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. 15th Payday, Salary"
          />
        </div>
        <div>
          <label className="field-label" htmlFor="payday-currency-select">
            Currency
          </label>
          <select
            id="payday-currency-select"
            className="input-dark"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
          >
            {CURRENCY_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="payday-amount-input">
          Paycheck Amount ({meta.code} {meta.symbol})
        </label>
        <input
          id="payday-amount-input"
          type="number"
          min={meta.decimals === 0 ? '1' : '0.01'}
          step={meta.decimals === 0 ? '1' : '0.01'}
          required
          className="input-dark tabular-num"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          placeholder="0.00"
        />
      </div>

      <div className="stack-sm" style={{ paddingTop: '0.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="field-label" style={{ marginBottom: 0 }}>
            Split Across Accounts
          </span>
          <span className={`status-pill tabular-num ${isBalanced ? 'positive' : 'critical'}`}>
            Total: {totalPct}%
          </span>
        </div>

        {accounts.map((acc) => {
          const pct = percents[acc.id] ?? 0;
          const previewUsdCents = totalUsdCents > 0 ? (totalUsdCents * pct) / 100 : 0;
          return (
            <div key={acc.id} className="sub-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', padding: '0.65rem 0.8rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                <BankEmblem bankKey={acc.bankKey} size={24} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {acc.accountName}
                  </div>
                  <div className="tabular-num" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    {formatMoney(previewUsdCents, currency)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
                <input
                  aria-label={`${acc.accountName} split percent`}
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  className="input-dark tabular-num"
                  style={{ width: 64, height: 34, padding: '0.2rem 0.45rem', textAlign: 'right', fontSize: '0.82rem' }}
                  value={pct}
                  onChange={(e) => {
                    const next = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                    setPercents((prev) => ({ ...prev, [acc.id]: next }));
                  }}
                />
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', fontWeight: 600 }}>%</span>
              </div>
            </div>
          );
        })}

        {!isBalanced && (
          <div style={{ fontSize: '0.74rem', color: 'var(--coral-text)' }}>
            Adjust percentages so the total equals 100% (currently {totalPct}%).
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', paddingTop: '0.4rem' }}>
        <button
          type="button"
          className="btn-text-link"
          style={{ fontSize: '0.76rem' }}
          onClick={() => setPercents(buildEqualPercents(accounts))}
        >
          Reset to equal split
        </button>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn-pill-dark" onClick={onClose}>
            Cancel
          </button>
          <button
            id="payday-split-submit"
            type="submit"
            className="btn-pill-cta"
            disabled={totalUsdCents <= 0 || !isBalanced}
          >
            Split Deposit
          </button>
        </div>
      </div>
    </form>
  );
}

export function PaydaySplitModal() {
  const { state, paydaySplitOpen, setPaydaySplitOpen, splitPaydayDeposit } = useFinance();

  useEffect(() => {
    if (!paydaySplitOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPaydaySplitOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paydaySplitOpen, setPaydaySplitOpen]);

  if (!paydaySplitOpen) return null;

  const cashAccounts = state.accounts.filter((a) => a.accountType !== 'credit');
  const handleClose = () => setPaydaySplitOpen(false);

  return (
    <div
      className="modal-overlay"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Payday Splitter"
    >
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <Split size={18} style={{ color: 'var(--accent-mid)' }} />
            <div>
              <h2 style={{ fontSize: '1.02rem', fontWeight: 600, color: 'var(--ink)' }}>
                Payday Splitter
              </h2>
              <p style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                Divide one paycheck across your accounts in a single step.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close payday splitter"
          >
            <X size={16} />
          </button>
        </div>

        {cashAccounts.length === 0 ? (
          <div className="empty-state-card" style={{ minHeight: 120 }}>
            <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              Connect at least one bank, e-wallet, or cash account first.
            </span>
          </div>
        ) : (
          <PaydaySplitForm
            key={cashAccounts.map((a) => a.id).join(',')}
            accounts={cashAccounts}
            initialCurrency={state.profile.currency}
            onConfirm={splitPaydayDeposit}
            onClose={handleClose}
          />
        )}
      </div>
    </div>
  );
}
