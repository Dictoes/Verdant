import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useFinance } from '../../context/FinanceContext';
import type { VirtualAccount } from '../../engine/types';
import { BankLogo } from '../BankLogos/BankLogo';
import { BankCard } from '../Cards/BankCard';

interface CardPreviewModalProps {
  accountId: string | null;
  onClose: () => void;
}

const ACCOUNT_TYPE_LABELS: Record<VirtualAccount['accountType'], string> = {
  checking: 'Checking',
  savings: 'Savings',
  ewallet: 'E-Wallet',
  credit: 'Credit Card',
  cash: 'Cash',
};

export function CardPreviewModal({ accountId, onClose }: CardPreviewModalProps) {
  const {
    state,
    editingAccountId,
    selectBankCard,
    setAddTxOpen,
    setTxFilterAccountId,
    setActiveTab,
    formatAmt,
  } = useFinance();

  useEffect(() => {
    if (!accountId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [accountId, onClose]);

  if (!accountId || editingAccountId) return null;

  const account = state.accounts.find((a) => a.id === accountId);
  if (!account) return null;

  const unpaidBills = state.bills.filter(
    (b) => b.isActive && b.accountId === account.id && b.lastPaidMonth !== state.activeMonth,
  );
  const unpaidSum = unpaidBills.reduce((s, b) => s + b.amountCents, 0);
  const recentTx = state.transactions
    .filter((t) => t.accountId === account.id && !t.archivedAt)
    .slice(0, 3);

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${account.institutionName} card details`}
    >
      <div className="modal-box fade-in stack-sm" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '0.7rem',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div>
            <BankLogo bankKey={account.bankKey} variant="full" />
            <p className="tabular-num" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: '0.18rem' }}>
              {account.accountName} · •••• {account.last4}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close card details"
          >
            <X size={16} />
          </button>
        </div>

        <BankCard account={account} selected />

        <div className="form-row-2">
          <div className="sub-card" style={{ padding: '0.7rem 0.85rem' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>Account Type</div>
            <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink)', marginTop: '0.15rem' }}>
              {ACCOUNT_TYPE_LABELS[account.accountType]}
            </div>
          </div>
          <div className="sub-card" style={{ padding: '0.7rem 0.85rem' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>Scheduled Bills</div>
            <div className="tabular-num" style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink)', marginTop: '0.15rem' }}>
              {unpaidBills.length > 0
                ? `${unpaidBills.length} unpaid · ${formatAmt(unpaidSum, { compact: true })}`
                : 'None scheduled'}
            </div>
          </div>
        </div>

        <div className="stack-sm">
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Recent Activity
          </div>
          {recentTx.length === 0 ? (
            <div className="sub-card" style={{ fontSize: '0.77rem', color: 'var(--ink-muted)', textAlign: 'center', padding: '0.85rem' }}>
              No transactions on this card yet.
            </div>
          ) : (
            <div className="sub-card" style={{ padding: '0.2rem 0.85rem' }}>
              {recentTx.map((tx) => (
                <div
                  key={tx.id}
                  className="list-divider-row"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', padding: '0.55rem 0' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {tx.merchant}
                    </div>
                    <div style={{ fontSize: '0.69rem', color: 'var(--ink-muted)' }}>
                      {tx.categoryName} · {tx.occurredOn}
                    </div>
                  </div>
                  <span
                    className="tabular-num"
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      color: tx.type === 'income' ? 'var(--emerald)' : 'var(--ink)',
                    }}
                  >
                    {tx.type === 'income'
                      ? formatAmt(tx.amountCents, { showPlus: true })
                      : formatAmt(-tx.amountCents)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="form-row-2" style={{ paddingTop: '0.25rem' }}>
          <button
            id="card-preview-view-ledger"
            type="button"
            className="btn-pill-dark"
            onClick={() => {
              onClose();
              setTxFilterAccountId(account.id);
              setActiveTab('ledger');
            }}
          >
            View Ledger
          </button>
          <button
            id="card-preview-record-entry"
            type="button"
            className="btn-pill-cta"
            onClick={() => {
              selectBankCard(account.id);
              onClose();
              setAddTxOpen(true);
            }}
          >
            Record Entry
          </button>
        </div>
      </div>
    </div>
  );
}
