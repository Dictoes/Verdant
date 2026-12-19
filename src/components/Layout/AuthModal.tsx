import { Lock, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { signInWithSupabase, signUpWithSupabase } from '../../services/financeService';

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, mode, userEmail, signOut, showToast } = useFinance();
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res =
        authMode === 'signin'
          ? await signInWithSupabase(email, password)
          : await signUpWithSupabase(email, password, displayName || 'Verdant Member');
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        showToast(
          authMode === 'signin'
            ? 'Signed in to Supabase'
            : 'Account created! Check your email or refresh.',
        );
        setAuthModalOpen(false);
        window.location.reload();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => setAuthModalOpen(false)}>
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
              Workspace Mode &amp; Supabase Auth
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              {isSupabaseConfigured
                ? 'Supabase project connected — sign in for cloud RLS sync.'
                : 'Currently running in Local Sandbox Mode (browser storage).'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close auth modal"
          >
            <X size={16} />
          </button>
        </div>

        {mode === 'supabase' && userEmail ? (
          <div className="stack-sm">
            <div className="sub-card">
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Signed in as</div>
              <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--ink)', marginTop: '0.2rem' }}>
                {userEmail}
              </div>
            </div>
            <button
              type="button"
              className="btn-pill-dark"
              onClick={() => {
                void signOut();
                setAuthModalOpen(false);
              }}
            >
              Sign Out &amp; Use Local Sandbox
            </button>
          </div>
        ) : !isSupabaseConfigured ? (
          <div className="stack-sm">
            <div
              className="sub-card"
              style={{
                borderColor: 'var(--accent-border)',
                background: 'var(--accent-soft)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--mint)', fontSize: '0.8rem', fontWeight: 600 }}>
                <Lock size={14} />
                <span>Local Sandbox Mode Active</span>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: '0.4rem', lineHeight: 1.5 }}>
                All mirrored bank accounts, bill alerts, CSV imports, and deterministic AI coaching work
                immediately with zero setup. To enable live Supabase Auth + Postgres RLS + Gemini Edge
                Functions, set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>{' '}
                in <code>.env</code> following <code>supabase/README.md</code>.
              </p>
            </div>
            <button
              type="button"
              className="btn-pill-cta"
              onClick={() => setAuthModalOpen(false)}
            >
              Continue in Sandbox Mode
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="stack-sm">
            <div className="seg-tabs" style={{ alignSelf: 'flex-start' }}>
              <button
                type="button"
                className={`seg-tab ${authMode === 'signin' ? 'active' : ''}`}
                onClick={() => setAuthMode('signin')}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`seg-tab ${authMode === 'signup' ? 'active' : ''}`}
                onClick={() => setAuthMode('signup')}
              >
                Create Account
              </button>
            </div>

            {authMode === 'signup' && (
              <div>
                <label className="field-label" htmlFor="auth-name">
                  Display Name
                </label>
                <input
                  id="auth-name"
                  className="input-dark"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Rivera"
                />
              </div>
            )}

            <div>
              <label className="field-label" htmlFor="auth-email">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                className="input-dark"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="field-label" htmlFor="auth-password">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                className="input-dark"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {errorMsg && (
              <div style={{ fontSize: '0.78rem', color: 'var(--coral-text)' }}>{errorMsg}</div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.4rem' }}>
              <button type="button" className="btn-pill-dark" onClick={() => setAuthModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-pill-cta" disabled={submitting}>
                {submitting ? 'Authenticating...' : authMode === 'signin' ? 'Sign In' : 'Sign Up'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
