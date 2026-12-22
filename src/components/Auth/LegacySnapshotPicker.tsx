import { useState } from 'react';
import type { LegacySnapshotChoice } from '../../services/neonFinanceService';

interface LegacySnapshotPickerProps {
  email: string;
  snapshots: LegacySnapshotChoice[];
  onImport: (storageKey: string) => Promise<{ error?: string }>;
  onCancel: () => Promise<void>;
}

export function LegacySnapshotPicker({
  email,
  snapshots,
  onImport,
  onCancel,
}: LegacySnapshotPickerProps) {
  const [selectedKey, setSelectedKey] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleImport = async () => {
    if (!selectedKey || submitting) return;
    setSubmitting(true);
    setErrorMessage('');
    try {
      const result = await onImport(selectedKey);
      if (result.error) setErrorMessage(result.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <div className="sidebar-brand" style={{ cursor: 'default' }}>
          <span className="sidebar-brand-mark" aria-hidden="true">V</span>
          <span>Verdant</span>
        </div>
      </header>
      <main className="auth-main">
        <section className="auth-card fade-in" aria-labelledby="legacy-import-title">
          <div className="auth-card-head">
            <h1 id="legacy-import-title" className="auth-card-title">Choose your saved finance data</h1>
            <p className="auth-card-subtitle">
              More than one browser backup matches {email}. Select the one you want to import.
              The other backups will remain in this browser.
            </p>
          </div>

          <div className="stack-sm" role="radiogroup" aria-label="Browser backups">
            {snapshots.map((snapshot) => (
              <label
                key={snapshot.storageKey}
                className="auth-field-card"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  cursor: submitting ? 'default' : 'pointer',
                  borderColor: selectedKey === snapshot.storageKey ? 'var(--accent)' : undefined,
                }}
              >
                <input
                  type="radio"
                  name="legacy-finance-snapshot"
                  value={snapshot.storageKey}
                  checked={selectedKey === snapshot.storageKey}
                  onChange={() => setSelectedKey(snapshot.storageKey)}
                  disabled={submitting}
                  style={{ marginTop: '0.2rem', accentColor: 'var(--accent)' }}
                />
                <span>
                  <strong>{snapshot.label}</strong>
                  <span style={{ display: 'block', marginTop: '0.25rem', color: 'var(--ink-muted)' }}>
                    {snapshot.displayName} · {snapshot.accountCount} accounts · {snapshot.transactionCount} transactions
                  </span>
                </span>
              </label>
            ))}
          </div>

          {errorMessage && (
            <div role="alert" className="auth-feedback error">{errorMessage}</div>
          )}

          <button
            type="button"
            className="btn-pill-cta auth-submit-cta"
            style={{ width: '100%', padding: '0.72rem 1rem', fontSize: '0.88rem' }}
            disabled={!selectedKey || submitting}
            onClick={() => void handleImport()}
          >
            {submitting ? 'Importing backup…' : 'Import selected backup'}
          </button>
          <button
            type="button"
            className="btn-pill-dark"
            style={{ width: '100%' }}
            disabled={submitting}
            onClick={() => void onCancel()}
          >
            Sign out and decide later
          </button>
        </section>
      </main>
    </div>
  );
}
