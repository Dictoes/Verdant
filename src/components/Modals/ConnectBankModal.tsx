import { Lock, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { BANK_CATALOG } from '../../data/seedData';
import {
  CURRENCY_CATALOG,
  CURRENCY_LIST,
  parseCurrencyToUsdBaseCents,
} from '../../engine/currency';
import type { BankKey, CurrencyCode, VirtualAccount } from '../../engine/types';
import { BankEmblem } from '../BankLogos/BankLogo';

export function ConnectBankModal() {
  const { state, connectBankOpen, setConnectBankOpen, addVirtualAccount, setCurrency } =
    useFinance();
  const [bankKey, setBankKey] = useState<BankKey>('bpi');
  const [accountName, setAccountName] = useState('BPI Savings & Checking');
  const [accountType, setAccountType] = useState<VirtualAccount['accountType']>('checking');
  const [last4, setLast4] = useState('4821');
  const [currencyOverride, setCurrencyOverride] = useState<CurrencyCode | null>(null);
  const [balanceInput, setBalanceInput] = useState('');

  if (!connectBankOpen) return null;

  const selectedTemplate =
    BANK_CATALOG.find((b) => b.key === bankKey) ?? BANK_CATALOG[0];
  const effectiveCurrency = currencyOverride ?? state.profile.currency;
  const currencyMeta = CURRENCY_CATALOG[effectiveCurrency] ?? CURRENCY_CATALOG.USD;

  const handleClose = () => {
    setCurrencyOverride(null);
    setConnectBankOpen(false);
  };

  const handleSelectTemplate = (key: BankKey) => {
    const tpl = BANK_CATALOG.find((b) => b.key === key) ?? BANK_CATALOG[0];
    setBankKey(tpl.key);
    setAccountName(tpl.defaultName);
    setAccountType(tpl.defaultType);
    setLast4(tpl.last4);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const balanceCents = parseCurrencyToUsdBaseCents(balanceInput, effectiveCurrency);
    const isFirstAccount = state.accounts.length === 0;
    addVirtualAccount({
      bankKey: selectedTemplate.key,
      institutionName: selectedTemplate.label,
      accountName: accountName.trim() || selectedTemplate.defaultName,
      accountType,
      currency: effectiveCurrency,
      last4: last4.trim() || '0000',
      balanceCents,
    });
    if (isFirstAccount && effectiveCurrency !== state.profile.currency) {
      setCurrency(effectiveCurrency);
    }
    setCurrencyOverride(null);
    setConnectBankOpen(false);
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
              Connect Bank Account
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Choose your bank or e-wallet to track its balance.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close connect bank modal"
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <div className="field-label">Select Bank / Wallet Logo</div>
          <div className="bank-picker-grid">
            {BANK_CATALOG.map((b) => (
              <button
                key={b.key}
                id={`bank-pick-${b.key}`}
                type="button"
                className={`bank-picker-btn ${bankKey === b.key ? 'selected' : ''}`}
                onClick={() => handleSelectTemplate(b.key)}
              >
                <BankEmblem bankKey={b.key} size={22} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {b.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="stack-sm">
          <div className="form-row-2">
            <div>
              <label className="field-label" htmlFor="connect-bank-institution">
                <span>Bank / Provider</span>
                <Lock size={11} style={{ color: 'var(--ink-faint)' }} aria-hidden="true" />
              </label>
              <input
                id="connect-bank-institution"
                className="input-dark"
                value={selectedTemplate.label}
                readOnly
                aria-readonly="true"
                title="Locked to the selected bank logo above"
                style={{
                  background: 'var(--surface-recessed)',
                  color: 'var(--ink-muted)',
                  cursor: 'not-allowed',
                }}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="connect-bank-name">
                Account Nickname
              </label>
              <input
                id="connect-bank-name"
                className="input-dark"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label className="field-label" htmlFor="connect-bank-type">
                Account Type
              </label>
              <select
                id="connect-bank-type"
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
              <label className="field-label" htmlFor="connect-bank-last4">
                Last 4 Digits
              </label>
              <input
                id="connect-bank-last4"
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
              <label className="field-label" htmlFor="connect-bank-currency">
                Balance Currency
              </label>
              <select
                id="connect-bank-currency"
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
              <label className="field-label" htmlFor="connect-bank-balance">
                Balance ({currencyMeta.code} {currencyMeta.symbol})
              </label>
              <input
                id="connect-bank-balance"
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
            <button
              type="button"
              className="btn-pill-dark"
              onClick={handleClose}
            >
              Cancel
            </button>
            <button id="connect-bank-submit" type="submit" className="btn-pill-cta">
              Add Branded Card
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
