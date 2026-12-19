import { useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import { CURRENCY_LIST, parseToCents } from '../engine/currency';
import type { CoachTone, CurrencyCode } from '../engine/types';
import { isSupabaseConfigured } from '../lib/supabase';
import { exportTransactionsCsv } from '../services/financeService';

export function SettingsPage() {
  const {
    state,
    theme,
    setTheme,
    mode,
    userEmail,
    updateProfile,
    resetDemoData,
    showToast,
    setAuthModalOpen,
  } = useFinance();

  const [displayName, setDisplayName] = useState(state.profile.displayName);
  const [monthlyIncome, setMonthlyIncome] = useState(
    String(Math.round(state.profile.monthlyIncomeCents / 100)),
  );
  const [coachTone, setCoachTone] = useState<CoachTone>(state.profile.coachTone);
  const [currency, setCurrency] = useState<CurrencyCode>(state.profile.currency);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    updateProfile({
      displayName: displayName.trim() || 'Verdant Member',
      monthlyIncomeCents: Math.max(0, parseToCents(monthlyIncome)),
      coachTone,
      currency,
    });
  };

  const handleDownloadCsv = () => {
    const csv = exportTransactionsCsv(state.transactions, state.profile.currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verdant-ledger-${state.activeMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported ledger CSV');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verdant-backup-${state.activeMonth}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported full JSON backup');
  };

  return (
    <div className="stack-lg fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings &amp; Backend Diagnostics</h1>
          <p className="page-subtitle">
            Customize appearance, currency, AI coach tone, data backups, and Supabase sync
          </p>
        </div>
      </div>

      <div className="split-12">
        <form onSubmit={handleSave} className="surface-card col-span-6 stack-sm">
          <h2 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--ink)' }}>
            Preferences &amp; Multi-Currency
          </h2>

          <div>
            <div className="field-label">Appearance</div>
            <div className="seg-tabs">
              <button
                id="settings-theme-light"
                type="button"
                className={`seg-tab ${theme === 'light' ? 'active' : ''}`}
                onClick={() => setTheme('light')}
              >
                Clean Daylight
              </button>
              <button
                id="settings-theme-dark"
                type="button"
                className={`seg-tab ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => setTheme('dark')}
              >
                Dark Slate
              </button>
            </div>
          </div>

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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="field-label" htmlFor="settings-currency">
                Display Currency
              </label>
              <select
                id="settings-currency"
                className="input-dark"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                {CURRENCY_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol}) — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="settings-income">
                Monthly Income Baseline (USD)
              </label>
              <input
                id="settings-income"
                type="number"
                className="input-dark tabular-num"
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(e.target.value)}
              />
            </div>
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
              <option value="balanced">Balanced (Clear &amp; Analytical)</option>
              <option value="direct">Direct (Concise Numbers First)</option>
              <option value="encouraging">Encouraging (Supportive Coaching)</option>
            </select>
          </div>

          <div style={{ paddingTop: '0.4rem' }}>
            <button id="settings-save-btn" type="submit" className="btn-pill-cta">
              Save Preferences
            </button>
          </div>
        </form>

        <div className="col-span-6 stack-md">
          <div className="surface-card stack-sm">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <h2 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--ink)' }}>
                Supabase &amp; Gemini Status
              </h2>
              <span className={`status-pill ${isSupabaseConfigured ? 'positive' : 'warning'}`}>
                {mode === 'supabase'
                  ? 'Live Supabase Connected'
                  : isSupabaseConfigured
                    ? 'Ready to Sign In'
                    : 'Local Sandbox Mode'}
              </span>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
              {mode === 'supabase' && userEmail
                ? `Signed in as ${userEmail}. All tables enforce PostgreSQL Row Level Security and Gemini calls run through Supabase Edge Functions.`
                : 'No Supabase env keys detected yet — running seamlessly with local storage and deterministic fallback math. Follow supabase/README.md to push 0001_initial_schema.sql, set GEMINI_API_KEY in Edge Function secrets, and deploy ai-coach & ai-insights.'}
            </p>
            <div>
              <button
                type="button"
                className="btn-pill-dark"
                onClick={() => setAuthModalOpen(true)}
              >
                {mode === 'supabase' ? 'Manage Session' : 'Open Auth / Connection Info'}
              </button>
            </div>
          </div>

          <div className="surface-card stack-sm">
            <h2 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--ink)' }}>
              Data Portability &amp; Demo Reset
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="button" className="btn-pill-dark" onClick={handleDownloadCsv}>
                Export Ledger CSV
              </button>
              <button type="button" className="btn-pill-dark" onClick={handleDownloadJson}>
                Export JSON Backup
              </button>
              <button
                id="reset-demo-btn"
                type="button"
                className="btn-pill-dark"
                style={{ borderColor: 'var(--coral-border)', color: 'var(--coral-text)', background: 'var(--coral-soft)' }}
                onClick={resetDemoData}
              >
                Reset Demo Data
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
