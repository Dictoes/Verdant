import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { BANK_CATALOG } from '../../data/seedData';
import { parseToCents } from '../../engine/currency';
import type { BankKey, VirtualAccount } from '../../engine/types';
import { BankEmblem } from '../BankLogos/BankLogo';

export function ConnectBankModal() {
  const { connectBankOpen, setConnectBankOpen, addVirtualAccount } = useFinance();
  const [bankKey, setBankKey] = useState<BankKey>('unionbank');
  const [institutionName, setInstitutionName] = useState('UnionBank');
  const [accountName, setAccountName] = useState('UnionBank Checking');
  const [accountType, setAccountType] = useState<VirtualAccount['accountType']>('checking');
  const [last4, setLast4] = useState('6104');
  const [balanceInput, setBalanceInput] = useState('1250.00');

  if (!connectBankOpen) return null;

  const handleSelectTemplate = (key: BankKey) => {
    const tpl = BANK_CATALOG.find((b) => b.key === key) ?? BANK_CATALOG[4];
    setBankKey(tpl.key);
    setInstitutionName(tpl.label);
    setAccountName(tpl.defaultName);
    setAccountType(tpl.defaultType);
    setLast4(tpl.last4);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const balanceCents = parseToCents(balanceInput);
    addVirtualAccount({
      bankKey,
      institutionName: institutionName.trim() || 'Bank',
      accountName: accountName.trim() || 'Primary Account',
      accountType,
      last4: last4.trim() || '0000',
      balanceCents,
    });
    setConnectBankOpen(false);
  };

  return (
    <div className="modal-overlay" onClick={() => setConnectBankOpen(false)}>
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
              Connect Mirrored Bank Account
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Select your bank or e-wallet — zero real bank credentials required.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConnectBankOpen(false)}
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
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="field-label" htmlFor="connect-bank-institution">
                Bank / Provider
              </label>
              <input
                id="connect-bank-institution"
                className="input-dark"
                required
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.8fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="field-label" htmlFor="connect-bank-type">
                Type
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
            <div>
              <label className="field-label" htmlFor="connect-bank-balance">
                Balance (USD Base)
              </label>
              <input
                id="connect-bank-balance"
                className="input-dark tabular-num"
                type="number"
                step="0.01"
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
              onClick={() => setConnectBankOpen(false)}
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
