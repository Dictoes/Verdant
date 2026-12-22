import {
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  Lock,
  LogOut,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  LEGAL_POLICIES,
  LEGAL_POLICY_ORDER,
  LEGAL_VERSION,
  type LegalPolicyKey,
} from '../data/legalPolicies';
import {
  CURRENCY_CATALOG,
  parseCurrencyToUsdBaseCents,
  usdBaseCentsToCurrencyAmount,
} from '../engine/currency';
import type { CoachTone } from '../engine/types';
import {
  exportMonthlySummaryReport,
  exportTransactionsCsv,
} from '../services/financeService';
import { GmailExpenseSync } from '../components/Settings/GmailExpenseSync';

const POLICY_ICONS: Record<LegalPolicyKey, typeof ShieldCheck> = {
  privacy: ShieldCheck,
  'terms-conditions': FileText,
  'data-security': Lock,
  'terms-of-use': CheckCircle2,
};

export function SettingsPage() {
  const {
    state,
    snapshot,
    authUser,
    userEmail,
    updateProfile,
    signOut,
    deleteAccount,
    openLegalModal,
    showToast,
  } = useFinance();

  const currency = state.profile.currency;
  const currencyMeta = CURRENCY_CATALOG[currency] ?? CURRENCY_CATALOG.USD;
  const [displayName, setDisplayName] = useState(state.profile.displayName);
  const [monthlyIncome, setMonthlyIncome] = useState(() =>
    usdBaseCentsToCurrencyAmount(state.profile.monthlyIncomeCents, currency).toFixed(
      currencyMeta.decimals,
    ),
  );
  const [coachTone, setCoachTone] = useState<CoachTone>(state.profile.coachTone);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    updateProfile({
      displayName: displayName.trim() || 'Verdant Member',
      monthlyIncomeCents: Math.max(0, parseCurrencyToUsdBaseCents(monthlyIncome, currency)),
      coachTone,
      currency,
    });
  };

  const handleDownloadCsv = () => {
    const csv = exportTransactionsCsv(state.transactions, currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verdant-ledger-${state.activeMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported ledger CSV');
  };

  const handleDownloadSummary = () => {
    const report = exportMonthlySummaryReport(state, snapshot);
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verdant-summary-${state.activeMonth}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported monthly summary');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verdant-backup-${state.activeMonth}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported backup JSON');
  };

  const handleDeleteAccount = async () => {
    if (deletePhrase.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      const res = await deleteAccount();
      if (res.error) {
        showToast(res.error);
      } else if (res.warning) {
        showToast(res.warning);
      }
    } finally {
      setDeleting(false);
    }
  };

  const acceptedDate = state.profile.legalAcceptedAt ?? authUser?.legalAcceptedAt;

  return (
    <div className="settings-shell fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Profile, account, data exports, and legal policies</p>
        </div>
      </div>

      {/* Profile */}
      <section className="settings-section">
        <div className="settings-section-head">
          <h2 className="settings-section-title">Profile</h2>
        </div>

        <form onSubmit={handleSave} className="settings-group">
          <div className="settings-form-body stack-sm">
            <div>
              <label className="field-label" htmlFor="settings-display-name">
                Display Name
              </label>
              <input
                id="settings-display-name"
                className="input-dark"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="form-row-2">
              <div>
                <label className="field-label" htmlFor="settings-income">
                  Monthly Income ({currency})
                </label>
                <input
                  id="settings-income"
                  type="number"
                  min="0"
                  step={currencyMeta.decimals === 0 ? '1' : '0.01'}
                  className="input-dark tabular-num"
                  value={monthlyIncome}
                  onChange={(e) => setMonthlyIncome(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="settings-tone">
                  AI Coach Tone
                </label>
                <select
                  id="settings-tone"
                  className="input-dark"
                  value={coachTone}
                  onChange={(e) => setCoachTone(e.target.value as CoachTone)}
                >
                  <option value="balanced">Balanced</option>
                  <option value="direct">Direct</option>
                  <option value="encouraging">Encouraging</option>
                </select>
              </div>
            </div>
          </div>

          <div className="settings-row settings-form-footer">
            <span className="settings-row-desc">
              Currency and theme are in the top bar.
            </span>
            <button id="settings-save-btn" type="submit" className="btn-pill-cta">
              Save Changes
            </button>
          </div>
        </form>
      </section>

      {/* Account */}
      <section className="settings-section">
        <div className="settings-section-head">
          <h2 className="settings-section-title">Account</h2>
        </div>

        <div className="settings-group">
          <div className="settings-row">
            <div className="settings-row-text">
              <div className="settings-row-title">Signed in</div>
              <div className="settings-row-desc">{userEmail}</div>
            </div>
            <button
              id="settings-signout-btn"
              type="button"
              className="btn-pill-dark"
              onClick={() => void signOut()}
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </section>

      <GmailExpenseSync />

      {/* Data & Privacy */}
      <section className="settings-section">
        <div className="settings-section-head">
          <h2 className="settings-section-title">Data &amp; Privacy</h2>
        </div>

        <div className="settings-group">
          <button
            type="button"
            className="settings-row-btn"
            onClick={handleDownloadCsv}
          >
            <div className="settings-row-leading">
              <Download size={16} className="settings-row-icon" />
              <div className="settings-row-text">
                <div className="settings-row-title">Export Ledger (CSV)</div>
                <div className="settings-row-desc">Download your transactions as a spreadsheet</div>
              </div>
            </div>
            <ChevronRight size={16} className="settings-row-chevron" />
          </button>

          <button
            id="settings-export-summary-btn"
            type="button"
            className="settings-row-btn"
            onClick={handleDownloadSummary}
          >
            <div className="settings-row-leading">
              <FileText size={16} className="settings-row-icon" />
              <div className="settings-row-text">
                <div className="settings-row-title">Export Monthly Summary</div>
                <div className="settings-row-desc">Download a clean snapshot for {state.activeMonth}</div>
              </div>
            </div>
            <ChevronRight size={16} className="settings-row-chevron" />
          </button>

          <button
            type="button"
            className="settings-row-btn"
            onClick={handleDownloadJson}
          >
            <div className="settings-row-leading">
              <Download size={16} className="settings-row-icon" />
              <div className="settings-row-text">
                <div className="settings-row-title">Export Backup (JSON)</div>
                <div className="settings-row-desc">Save a complete backup of your account</div>
              </div>
            </div>
            <ChevronRight size={16} className="settings-row-chevron" />
          </button>

          <button
            id="delete-account-open-btn"
            type="button"
            className="settings-row-btn danger"
            onClick={() => {
              setConfirmDeleteOpen((prev) => !prev);
              setDeletePhrase('');
            }}
          >
            <div className="settings-row-leading">
              <Trash2 size={16} className="settings-row-icon" />
              <div className="settings-row-text">
                <div className="settings-row-title">Delete Account</div>
                <div className="settings-row-desc">Permanently erase your account and all data</div>
              </div>
            </div>
            <ChevronRight size={16} className="settings-row-chevron" />
          </button>

          {confirmDeleteOpen && (
            <div className="settings-delete-panel fade-in">
              <div className="settings-row-title" style={{ color: 'var(--coral-text)' }}>
                Type DELETE to confirm
              </div>
              <p className="settings-row-desc">
                This permanently removes your account and cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                <input
                  id="delete-account-confirm-input"
                  type="text"
                  className="input-dark"
                  style={{ maxWidth: 180 }}
                  value={deletePhrase}
                  onChange={(e) => setDeletePhrase(e.target.value)}
                  placeholder="DELETE"
                />
                <button
                  id="delete-account-confirm-btn"
                  type="button"
                  className="btn-pill-dark"
                  disabled={deletePhrase.trim().toUpperCase() !== 'DELETE' || deleting}
                  style={{
                    background: 'var(--danger-solid)',
                    borderColor: 'var(--danger-solid)',
                    color: '#FFFFFF',
                  }}
                  onClick={() => void handleDeleteAccount()}
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Legal */}
      <section id="settings-legal-card" className="settings-section">
        <div className="settings-section-head">
          <h2 className="settings-section-title">Legal</h2>
          <span className="settings-section-meta tabular-num">
            {acceptedDate
              ? `Accepted ${state.profile.legalVersion ?? LEGAL_VERSION} · ${new Date(acceptedDate).toLocaleDateString()}`
              : `Version ${LEGAL_VERSION}`}
          </span>
        </div>

        <div className="settings-legal-grid">
          {LEGAL_POLICY_ORDER.map((key) => {
            const p = LEGAL_POLICIES[key];
            const Icon = POLICY_ICONS[key];
            return (
              <button
                key={key}
                id={`settings-policy-${key}`}
                type="button"
                className="settings-legal-card"
                onClick={() => openLegalModal(key)}
              >
                <span className="policy-link-icon">
                  <Icon size={16} />
                </span>
                <span className="settings-row-text" style={{ flex: 1 }}>
                  <span className="settings-row-title" style={{ display: 'block' }}>
                    {p.shortLabel}
                  </span>
                  <span className="settings-row-desc" style={{ display: 'block' }}>
                    {p.badge}
                  </span>
                </span>
                <ChevronRight size={15} className="settings-row-chevron" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
