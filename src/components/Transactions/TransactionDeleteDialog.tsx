import { useEffect } from 'react';
import type { Transaction } from '../../engine/types';

interface TransactionDeleteDialogProps {
  transaction: Transaction | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function TransactionDeleteDialog({
  transaction,
  onCancel,
  onConfirm,
}: TransactionDeleteDialogProps) {
  useEffect(() => {
    if (!transaction) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [transaction, onCancel]);

  if (!transaction) return null;

  return (
    <div
      className="modal-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="transaction-delete-title"
      aria-describedby="transaction-delete-description"
      onClick={onCancel}
    >
      <div className="modal-box fade-in" onClick={(event) => event.stopPropagation()}>
        <h2
          id="transaction-delete-title"
          style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--ink)' }}
        >
          Delete transaction permanently?
        </h2>
        <p
          id="transaction-delete-description"
          style={{ marginTop: '0.55rem', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}
        >
          Are you sure you want to delete this transaction permanently?
        </p>
        <p style={{ marginTop: '0.35rem', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
          {transaction.merchant}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.55rem', marginTop: '1.2rem' }}>
          <button type="button" className="btn-pill-outline" onClick={onCancel} autoFocus>
            No
          </button>
          <button type="button" className="btn-pill-cta" onClick={onConfirm}>
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}
