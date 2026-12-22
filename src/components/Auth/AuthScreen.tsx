import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState, type FormEvent, type MouseEvent as ReactMouseEvent } from 'react';
import {
  LEGAL_POLICY_ORDER,
  LEGAL_POLICIES,
  LEGAL_VERSION,
  type LegalPolicyKey,
} from '../../data/legalPolicies';
import { isNeonAuthEnabled } from '../../lib/backend';
import { evaluatePasswordStrength } from '../../services/authService';
import type { ThemeMode } from '../../context/FinanceContext';

const CURRENT_YEAR = new Date().getFullYear();

type AuthMode = 'signin' | 'signup' | 'reset';

interface AuthScreenProps {
  theme: ThemeMode;
  onToggleTheme: (e?: ReactMouseEvent<HTMLElement>) => void;
  onOpenLegal: (tab: LegalPolicyKey) => void;
  legalConsentAccepted: boolean;
  onLegalConsentChange: (accepted: boolean) => void;
  onSignIn: (input: { email: string; password: string }) => Promise<{ error?: string }>;
  onSignUp: (input: {
    email: string;
    password: string;
    displayName: string;
    legalVersion: string;
  }) => Promise<{ error?: string; success?: boolean }>;
  onResetPassword: (input: {
    email: string;
    newPassword?: string;
  }) => Promise<{ message?: string; error?: string }>;
}

export function AuthScreen({
  theme,
  onToggleTheme,
  onOpenLegal,
  legalConsentAccepted,
  onLegalConsentChange,
  onSignIn,
  onSignUp,
  onResetPassword,
}: AuthScreenProps) {
  const hasPasswordResetToken = typeof window !== 'undefined' &&
    window.location.pathname === '/reset-password' &&
    Boolean(new URLSearchParams(window.location.search).get('token'));
  const [authMode, setAuthMode] = useState<AuthMode>(hasPasswordResetToken ? 'reset' : 'signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const meetsSignupPassword =
    strength.checks.minLength && strength.checks.hasLetter && strength.checks.hasNumber;

  const canSubmitSignup =
    Boolean(displayName.trim()) &&
    Boolean(email.trim()) &&
    meetsSignupPassword &&
    passwordsMatch &&
    legalConsentAccepted &&
    !submitting;

  const canSubmitReset = hasPasswordResetToken
    ? meetsSignupPassword && passwordsMatch && !submitting
    : isNeonAuthEnabled
      ? Boolean(email.trim()) && !submitting
      : Boolean(email.trim()) && meetsSignupPassword && passwordsMatch && !submitting;

  const switchMode = (next: AuthMode) => {
    setAuthMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      if (authMode === 'signin') {
        const res = await onSignIn({ email, password });
        if (res.error) setErrorMsg(res.error);
      } else if (authMode === 'signup') {
        if (!legalConsentAccepted) {
          setErrorMsg('Please agree to all four legal & privacy policies to create your account.');
          return;
        }
        if (!passwordsMatch) {
          setErrorMsg('Passwords do not match.');
          return;
        }
        const res = await onSignUp({
          email,
          password,
          displayName,
          legalVersion: LEGAL_VERSION,
        });
        if (res.error) {
          setErrorMsg(res.error);
        } else if (!res.success) {
          setErrorMsg('Signup did not complete. Please try again; if it continues, check the Vite terminal for the request error.');
        } else {
          setInfoMsg('Account created successfully.');
        }
      } else {
        const requiresNewPassword = !isNeonAuthEnabled || hasPasswordResetToken;
        if (requiresNewPassword && !passwordsMatch) {
          setErrorMsg('New passwords do not match.');
          return;
        }
        const res = await onResetPassword({
          email,
          newPassword: requiresNewPassword ? password : undefined,
        });
        if (res.error) {
          setErrorMsg(res.error);
        } else {
          setInfoMsg(res.message ?? 'Password reset completed.');
          if (requiresNewPassword) {
            setAuthMode('signin');
            setPassword('');
            setConfirmPassword('');
          }
        }
      }
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'The account request failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Top Bar */}
      <header className="auth-topbar">
        <div className="sidebar-brand" style={{ cursor: 'default' }}>
          <span className="sidebar-brand-mark" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="9" fill="#0F5132" />
              <path
                d="M9 19.5L14 14.5L17.5 18L23 11.5"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M19.5 11.5H23V15"
                stroke="#6EE7B7"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>Verdant</span>
        </div>

        <button
          id="auth-theme-toggle"
          type="button"
          className="icon-circle-btn"
          onClick={(e) => onToggleTheme(e)}
          aria-label="Toggle color theme"
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          <span key={theme} className="theme-icon-swap">
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </span>
        </button>
      </header>

      {/* Mobile-only Emerald Curved Header Banner */}
      <div className={`auth-mobile-banner ${authMode === 'signin' ? 'signin' : 'compact'}`}>
        {authMode === 'signin' ? (
          <>
            <div className="auth-mobile-logo-box" aria-hidden="true">
              <svg width="36" height="36" viewBox="0 0 32 32" fill="none">
                <path
                  d="M6 21L12.5 14.5L17 19L26 9.5"
                  stroke="#0F5132"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M21 9.5H26V14.5"
                  stroke="#10B981"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <button
              type="button"
              className="auth-mobile-icon-btn auth-mobile-theme-corner"
              onClick={(e) => onToggleTheme(e)}
              aria-label="Toggle color theme"
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              <span key={theme} className="theme-icon-swap">
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="auth-mobile-icon-btn"
              onClick={() => switchMode('signin')}
              aria-label="Back to Sign In"
            >
              <ArrowLeft size={18} />
            </button>
            <span className="auth-mobile-banner-title">
              {authMode === 'signup' ? 'Sign Up' : 'Reset Password'}
            </span>
            <button
              type="button"
              className="auth-mobile-icon-btn"
              onClick={(e) => onToggleTheme(e)}
              aria-label="Toggle color theme"
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              <span key={theme} className="theme-icon-swap">
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </span>
            </button>
          </>
        )}
      </div>

      {/* Main Split Container */}
      <main className="auth-main">
        <div className="auth-grid">
          {/* Left Brand & Privacy Value Panel */}
          <section className="auth-brand-panel">
            <h1 className="auth-hero-title">
              Personal finance, built for clarity.
            </h1>

            <p className="auth-hero-subtitle">
              Track accounts, bills, budgets, and savings in one private workspace.
            </p>

            <div className="auth-feature-list">
              <div className="auth-feature-item">
                <div className="auth-feature-icon">
                  <UserCheck size={17} />
                </div>
                <div>
                  <div className="auth-feature-title">Private by design</div>
                  <div className="auth-feature-desc">
                    Your accounts and transactions stay tied to your login.
                  </div>
                </div>
              </div>

              <div className="auth-feature-item">
                <div className="auth-feature-icon">
                  <ShieldCheck size={17} />
                </div>
                <div>
                  <div className="auth-feature-title">No bank passwords required</div>
                  <div className="auth-feature-desc">
                    Track BPI, MariBank, GoTyme, GCash, Maya, BDO, and Cash manually or via CSV.
                  </div>
                </div>
              </div>

              <div className="auth-feature-item">
                <div className="auth-feature-icon">
                  <Sparkles size={17} />
                </div>
                <div>
                  <div className="auth-feature-title">Interactive walkthrough</div>
                  <div className="auth-feature-desc">
                    Step-by-step voice guidance whenever you want a quick tour.
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Right Interactive Auth Card */}
          <section className="auth-card fade-in" data-mode={authMode} aria-label="Account authentication">
            {authMode !== 'reset' && (
              <div
                className="seg-tabs auth-mode-tabs"
                style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr' }}
              >
                <button
                  id="auth-mode-signin"
                  type="button"
                  className={`seg-tab ${authMode === 'signin' ? 'active' : ''}`}
                  onClick={() => switchMode('signin')}
                >
                  Sign In
                </button>
                <button
                  id="auth-mode-signup"
                  type="button"
                  className={`seg-tab ${authMode === 'signup' ? 'active' : ''}`}
                  onClick={() => switchMode('signup')}
                >
                  Create Account
                </button>
              </div>
            )}

            <div className={`auth-card-head auth-card-head--${authMode}`}>
              <h2 className="auth-card-title">
                {authMode === 'signin'
                  ? 'Welcome back'
                  : authMode === 'signup'
                    ? 'Create your account'
                    : 'Reset password'}
              </h2>
              <p className="auth-card-subtitle">
                {authMode === 'signin'
                  ? 'Sign in to continue to Verdant.'
                  : authMode === 'signup'
                    ? 'Starts empty with no sample data.'
                    : isNeonAuthEnabled && !hasPasswordResetToken
                      ? 'We will send a reset link to your email.'
                      : 'Enter your email and choose a new password.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="stack-sm">
              {authMode === 'signup' && (
                <div className="auth-field-card">
                  <label className="field-label" htmlFor="auth-display-name">
                    Full Name / Display Name
                  </label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon" aria-hidden="true">
                      <User size={15} />
                    </span>
                    <input
                      id="auth-display-name"
                      type="text"
                      required
                      className="input-dark"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Alex Rivera"
                      autoComplete="name"
                    />
                  </div>
                </div>
              )}

              {!hasPasswordResetToken && (
                <div className="auth-field-card">
                  <label className="field-label" htmlFor="auth-email">
                    Email Address
                  </label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon" aria-hidden="true">
                      <Mail size={15} />
                    </span>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      className="input-dark"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                    />
                  </div>
                </div>
              )}

              {(authMode !== 'reset' || !isNeonAuthEnabled || hasPasswordResetToken) && (
                <div className="auth-field-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <label className="field-label" htmlFor="auth-password">
                      {authMode === 'reset' ? 'New Password' : 'Password'}
                    </label>
                    {authMode === 'signin' && (
                      <button
                        id="auth-forgot-btn"
                        type="button"
                        className="btn-text-link"
                        style={{ fontSize: '0.73rem', marginBottom: '0.35rem' }}
                        onClick={() => switchMode('reset')}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="password-input-wrap auth-input-wrap">
                    <span className="auth-input-icon" aria-hidden="true">
                      <Lock size={15} />
                    </span>
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      className="input-dark"
                      style={{ paddingRight: '2.5rem' }}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={authMode === 'signin' ? 'Enter your password' : 'At least 8 characters'}
                      autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>

                  {(authMode === 'signup' || (authMode === 'reset' && (!isNeonAuthEnabled || hasPasswordResetToken))) &&
                    password.length > 0 && (
                      <div className="password-strength-wrap">
                        <div className="password-strength-bars" aria-hidden="true">
                          {[1, 2, 3, 4].map((lvl) => (
                            <span
                              key={lvl}
                              className={`strength-bar ${
                                strength.score >= lvl
                                  ? strength.score <= 1
                                    ? 'weak'
                                    : strength.score === 2
                                      ? 'fair'
                                      : 'strong'
                                  : ''
                              }`}
                            />
                          ))}
                        </div>
                        <div className="password-strength-meta">
                          <span>Strength: <strong>{strength.label}</strong></span>
                          <span className="password-checks">
                            <span className={strength.checks.minLength ? 'ok' : ''}>
                              <Check size={11} /> 8+ chars
                            </span>
                            <span
                              className={
                                strength.checks.hasLetter && strength.checks.hasNumber ? 'ok' : ''
                              }
                            >
                              <Check size={11} /> Letter &amp; number
                            </span>
                          </span>
                        </div>
                      </div>
                    )}
                </div>
              )}

              {(authMode === 'signup' || (authMode === 'reset' && (!isNeonAuthEnabled || hasPasswordResetToken))) && (
                <div className="auth-field-card">
                  <label className="field-label" htmlFor="auth-confirm-password">
                    Confirm {authMode === 'reset' ? 'New ' : ''}Password
                  </label>
                  <div className="password-input-wrap auth-input-wrap">
                    <span className="auth-input-icon" aria-hidden="true">
                      <Lock size={15} />
                    </span>
                    <input
                      id="auth-confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      required
                      className="input-dark"
                      style={{ paddingRight: '2.5rem' }}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {confirmPassword.length > 0 && !passwordsMatch && (
                    <div style={{ fontSize: '0.73rem', color: 'var(--coral-text)', marginTop: '0.3rem' }}>
                      Passwords do not match yet.
                    </div>
                  )}
                </div>
              )}

              {authMode === 'signup' && (
                <label className="consent-box" htmlFor="auth-legal-consent">
                  <input
                    id="auth-legal-consent"
                    type="checkbox"
                    checked={legalConsentAccepted}
                    onChange={(e) => onLegalConsentChange(e.target.checked)}
                    style={{ marginTop: '0.18rem', accentColor: 'var(--accent)', flexShrink: 0 }}
                  />
                  <span>
                    I have read and agree to the{' '}
                    <button
                      type="button"
                      className="inline-legal-link"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal('privacy');
                      }}
                    >
                      Privacy Policy
                    </button>
                    ,{' '}
                    <button
                      type="button"
                      className="inline-legal-link"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal('terms-conditions');
                      }}
                    >
                      Terms &amp; Conditions
                    </button>
                    ,{' '}
                    <button
                      type="button"
                      className="inline-legal-link"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal('data-security');
                      }}
                    >
                      Data Security Policy
                    </button>
                    , and{' '}
                    <button
                      type="button"
                      className="inline-legal-link"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal('terms-of-use');
                      }}
                    >
                      Terms of Use
                    </button>
                    .
                  </span>
                </label>
              )}

              {errorMsg && (
                <div role="alert" className="auth-feedback error">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div role="status" className="auth-feedback success">
                  {infoMsg}
                </div>
              )}

              <button
                id="auth-submit-btn"
                type="submit"
                className="btn-pill-cta auth-submit-cta"
                style={{ width: '100%', padding: '0.72rem 1rem', fontSize: '0.88rem', marginTop: '0.2rem' }}
                disabled={
                  authMode === 'signup'
                    ? !canSubmitSignup
                    : authMode === 'reset'
                      ? !canSubmitReset
                      : submitting
                }
              >
                {!submitting && (authMode === 'signin' || authMode === 'signup') && (
                  <Lock size={14} aria-hidden="true" />
                )}
                <span>
                  {submitting
                    ? 'Please wait...'
                    : authMode === 'signin'
                      ? 'Sign In'
                      : authMode === 'signup'
                        ? 'Create Account'
                        : isNeonAuthEnabled && !hasPasswordResetToken
                          ? 'Send Reset Link'
                          : 'Update Password'}
                </span>
              </button>

              {authMode === 'reset' && (
                <button
                  type="button"
                  className="btn-pill-dark"
                  style={{ width: '100%' }}
                  onClick={() => switchMode('signin')}
                >
                  Back to Sign In
                </button>
              )}
            </form>

            {authMode !== 'reset' && (
              <div className="auth-switch-hint">
                {authMode === 'signin' ? (
                  <>
                    New to Verdant?{' '}
                    <button
                      type="button"
                      className="inline-legal-link"
                      onClick={() => switchMode('signup')}
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      className="inline-legal-link"
                      onClick={() => switchMode('signin')}
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Bottom Legal Footer */}
      <footer className="auth-footer">
        <span>© {CURRENT_YEAR} Verdant Finance</span>
        <nav className="auth-footer-links" aria-label="Legal policies">
          {LEGAL_POLICY_ORDER.map((key) => (
            <button
              key={key}
              type="button"
              className="auth-footer-link"
              onClick={() => onOpenLegal(key)}
            >
              {LEGAL_POLICIES[key].shortLabel}
            </button>
          ))}
        </nav>
      </footer>
    </div>
  );
}
