import {
  Archive,
  Compass,
  Landmark,
  LayoutGrid,
  Moon,
  PieChart,
  ReceiptText,
  Settings,
  Sparkles,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { useFinance, type NavTab } from '../../context/FinanceContext';
import { CURRENCY_LIST } from '../../engine/currency';
import type { CurrencyCode } from '../../engine/types';

interface SidebarNavProps {
  mobileOpen: boolean;
  onClose: () => void;
}

const PRIMARY_ITEMS: { id: NavTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'home', label: 'Overview', icon: LayoutGrid },
  { id: 'accounts', label: 'Accounts & Bills', icon: Landmark },
  { id: 'ledger', label: 'Transactions', icon: ReceiptText },
  { id: 'archive', label: 'Archive', icon: Archive },
  { id: 'budgets', label: 'Budgets', icon: PieChart },
  { id: 'goals', label: 'Goals & Debt', icon: Target },
];

const ASSISTANT_ITEMS: { id: NavTab; label: string; icon: typeof Sparkles }[] = [
  { id: 'coach', label: 'AI Coach', icon: Sparkles },
];

const ACCOUNT_ITEMS: { id: NavTab; label: string; icon: typeof Settings }[] = [
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function SidebarNav({ mobileOpen, onClose }: SidebarNavProps) {
  const {
    state,
    snapshot,
    activeTab,
    setActiveTab,
    authUser,
    theme,
    toggleTheme,
    setCurrency,
    startGuide,
    formatAmt,
  } = useFinance();

  const alertCount = snapshot.alerts.length;
  const displayName = state.profile.displayName || authUser?.displayName || 'Member';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'M';

  const handleSelect = (tab: NavTab) => {
    setActiveTab(tab);
    onClose();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="backdrop show-tablet-down"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${mobileOpen ? 'open' : ''}`}
        aria-label="Primary sidebar navigation"
      >
        <div className="sidebar-top-row">
          <button
            id="nav-brand-home"
            type="button"
            className="sidebar-brand"
            onClick={() => handleSelect('home')}
          >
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
          </button>

          <button
            type="button"
            className="icon-circle-btn show-tablet-down"
            style={{ width: 30, height: 30 }}
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={15} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Workspace sections">
          <div className="sidebar-group">
            <div className="sidebar-section-label">Menu</div>
            {PRIMARY_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`nav-tab-${id}`}
                type="button"
                className={`sidebar-nav-item ${activeTab === id ? 'active' : ''}`}
                onClick={() => handleSelect(id)}
              >
                <span className="sidebar-nav-left">
                  <Icon size={17} strokeWidth={activeTab === id ? 2.1 : 1.8} />
                  <span>{label}</span>
                </span>
                {id === 'accounts' && alertCount > 0 && (
                  <span className="nav-badge-alert tabular-num">{alertCount}</span>
                )}
              </button>
            ))}
          </div>

          <div className="sidebar-group">
            <div className="sidebar-section-label">Assistant</div>
            {ASSISTANT_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`nav-tab-${id}`}
                type="button"
                className={`sidebar-nav-item ${activeTab === id ? 'active' : ''}`}
                onClick={() => handleSelect(id)}
              >
                <span className="sidebar-nav-left">
                  <Icon size={17} strokeWidth={activeTab === id ? 2.1 : 1.8} />
                  <span>{label}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="sidebar-group">
            <div className="sidebar-section-label">Account</div>
            {ACCOUNT_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`nav-tab-${id}`}
                type="button"
                className={`sidebar-nav-item ${activeTab === id ? 'active' : ''}`}
                onClick={() => handleSelect(id)}
              >
                <span className="sidebar-nav-left">
                  <Icon size={17} strokeWidth={activeTab === id ? 2.1 : 1.8} />
                  <span>{label}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="sidebar-group sidebar-mobile-controls">
            <div className="sidebar-section-label">Preferences</div>
            <select
              id="mobile-drawer-currency"
              aria-label="Mobile display currency"
              className="input-dark sidebar-currency-select"
              value={state.profile.currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            >
              {CURRENCY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol}) · {c.name}
                </option>
              ))}
            </select>
            <div className="sidebar-mobile-actions">
              <button
                id="mobile-drawer-theme"
                type="button"
                className="sidebar-mobile-action-btn"
                onClick={(e) => toggleTheme(e)}
                aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              >
                {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
                <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
              </button>
              <button
                id="mobile-drawer-guide"
                type="button"
                className="sidebar-mobile-action-btn"
                onClick={() => {
                  onClose();
                  startGuide();
                }}
                aria-label="Open Guide"
              >
                <Compass size={15} />
                <span>Guide</span>
              </button>
            </div>
          </div>
        </nav>

        <div className="sidebar-footer-card">
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--ink-muted)' }}>
              Total Cash
            </div>
            <div
              className="tabular-num"
              style={{
                fontSize: '1.08rem',
                fontWeight: 700,
                color: 'var(--ink)',
                marginTop: '0.15rem',
              }}
            >
              {formatAmt(snapshot.liquidCashCents)}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--ink-faint)', marginTop: '0.1rem' }}>
              {state.accounts.length} account{state.accounts.length === 1 ? '' : 's'}
            </div>
          </div>

          <button
            type="button"
            className="sidebar-user-row"
            onClick={() => handleSelect('settings')}
            aria-label="Open account settings"
          >
            <span className="sidebar-user-avatar" aria-hidden="true">
              {initial}
            </span>
            <span style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
              <span className="sidebar-user-name" style={{ display: 'block' }}>
                {displayName}
              </span>
              <span className="sidebar-user-email" style={{ display: 'block' }}>
                {authUser?.email ?? ''}
              </span>
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
