import { Lock, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  CURRENCY_CATALOG,
  CURRENCY_LIST,
  parseCurrencyToUsdBaseCents,
  usdBaseCentsToCurrencyAmount,
} from '../../engine/currency';
import type { CurrencyCode, VirtualAccount } from '../../engine/types';
import { BankEmblem } from '../BankLogos/BankLogo';

interface EditBankFormProps {
  account: VirtualAccount;
  initialCurrency: CurrencyCode;
  onSave: (patch: {
    accountName: string;
    accountType: VirtualAccount['accountType'];
    currency?: CurrencyCode;
    last4: string;
    balanceCents: number;
  }) => void;
  onClose: () => void;
}

function EditBankForm({ account, initialCurrency, onSave, onClose }: EditBankFormProps) {
  const [accountName, setAccountName] = useState(account.accountName);
  const [accountType, setAccountType] = useState<VirtualAccount['accountType']>(
    account.accountType,
  );
  const [last4, setLast4] = useState(account.last4);
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [balanceInput, setBalanceInput] = useState(() => {
    const absCents =
      account.accountType === 'credit'
        ? Math.abs(account.balanceCents)
        : account.balanceCents;
    const meta = CURRENCY_CATALOG[initialCurrency] ?? CURRENCY_CATALOG.USD;
    return usdBaseCentsToCurrencyAmount(absCents, initialCurrency).toFixed(meta.decimals);
  });

  const currencyMeta = CURRENCY_CATALOG[currency] ?? CURRENCY_CATALOG.USD;

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    const currentUsdCents = parseCurrencyToUsdBaseCents(balanceInput, currency);
    const nextMeta = CURRENCY_CATALOG[nextCurrency] ?? CURRENCY_CATALOG.USD;
    setCurrency(nextCurrency);
    setBalanceInput(usdBaseCentsToCurrencyAmount(currentUsdCents, nextCurrency).toFixed(nextMeta.decimals));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const balanceCents = parseCurrencyToUsdBaseCents(balanceInput, currency);
    onSave({
      accountName: accountName.trim() || account.institutionName,
      accountType,
      currency,
      last4: last4.trim() || '0000',
      balanceCents,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="stack-sm">
      <div className="form-row-2">
        <div>
          <label className="field-label" htmlFor="edit-bank-institution">
            <span>Bank / Provider</span>
            <Lock size={11} style={{ color: 'var(--ink-faint)' }} aria-hidden="true" />
          </label>
          <input
            id="edit-bank-institution"
            className="input-dark"
            value={account.institutionName}
            readOnly
            aria-readonly="true"
            style={{
              background: 'var(--surface-recessed)',
              color: 'var(--ink-muted)',
              cursor: 'not-allowed',
            }}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="edit-bank-name">
            Account Nickname
          </label>
          <input
            id="edit-bank-name"
            className="input-dark"
            required
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
          />
        </div>
      </div>

      <div className="form-row-2">
        <div>
          <label className="field-label" htmlFor="edit-bank-type">
            Account Type
          </label>
          <select
            id="edit-bank-type"
            className="input-dark"
            value={accountType}
            onChange={(e) => setAccountType(e.target.value as VirtualAccount['accountType'])}
          >
            <option value="checking">Checking</option>
            <option value="savings">Savings</option>
            <option value="ewallet">E-Wallet</option>
            <option value="credit">Credit Card</option>
            <option value="cash">Cash</option>
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="edit-bank-last4">
            Last 4 Digits
          </label>
          <input
            id="edit-bank-last4"
            className="input-dark tabular-num"
            maxLength={4}
            required
            value={last4}
            onChange={(e) => setLast4(e.target.value)}
          />
        </div>
      </div>

      <div className="form-row-2">
        <div>
          <label className="field-label" htmlFor="edit-bank-currency">
            Balance Currency
          </label>
          <select
            id="edit-bank-currency"
            className="input-dark"
            value={currency}
            onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
          >
            {CURRENCY_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol}) · {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="edit-bank-balance">
            {accountType === 'credit' ? 'Balance Due' : 'Balance'} ({currencyMeta.code} {currencyMeta.symbol})
          </label>
          <input
            id="edit-bank-balance"
            className="input-dark tabular-num"
            type="number"
            step={currencyMeta.decimals === 0 ? '1' : '0.01'}
            required
            value={balanceInput}
            onChange={(e) => setBalanceInput(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.4rem' }}>
        <button type="button" className="btn-pill-dark" onClick={onClose}>
          Cancel
        </button>
        <button id="edit-bank-submit" type="submit" className="btn-pill-cta">
          Save Changes
        </button>
      </div>
    </form>
  );
}

export function EditBankModal() {
  const {
    state,
    editingAccountId,
    setEditingAccountId,
    updateVirtualAccount,
  } = useFinance();

  useEffect(() => {
    if (!editingAccountId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingAccountId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingAccountId, setEditingAccountId]);

  if (!editingAccountId) return null;

  const account = state.accounts.find((a) => a.id === editingAccountId);
  if (!account) return null;

  const handleClose = () => setEditingAccountId(null);

  return (
    <div
      className="modal-overlay"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${account.accountName}`}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <BankEmblem bankKey={account.bankKey} size={28} />
            <div>
              <h2 style={{ fontSize: '1.02rem', fontWeight: 600, color: 'var(--ink)' }}>
                Edit {account.institutionName} Card
              </h2>
              <p style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                Update nickname, type, last 4 digits, or balance.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close edit bank modal"
          >
            <X size={16} />
          </button>
        </div>

        <EditBankForm
          key={account.id}
          account={account}
          initialCurrency={account.currency ?? state.profile.currency}
          onSave={(patch) => updateVirtualAccount(account.id, patch)}
          onClose={handleClose}
        />
      </div>
    </div>
  );
}
