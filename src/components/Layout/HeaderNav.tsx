import { Bell, Menu, Moon, Plus, Sparkles, Sun } from 'lucide-react';
import { useFinance, type NavTab } from '../../context/FinanceContext';
import { CURRENCY_LIST } from '../../engine/currency';
import type { CurrencyCode } from '../../engine/types';

interface HeaderNavProps {
  onOpenMobileNav: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  home: 'Overview',
  accounts: 'Accounts & Bills',
  ledger: 'Transactions',
  budgets: 'Budgets',
  goals: 'Goals & Debt',
  coach: 'AI Coach',
  settings: 'Settings',
};

const MOBILE_TABS: { id: NavTab; label: string }[] = [
  { id: 'home', label: 'Overview' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'ledger', label: 'Ledger' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'goals', label: 'Goals' },
  { id: 'coach', label: 'AI Coach' },
  { id: 'settings', label: 'Settings' },
];

export function HeaderNav({ onOpenMobileNav }: HeaderNavProps) {
  const {
    state,
    snapshot,
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    setCurrency,
    setAlertsDrawerOpen,
    setAddTxOpen,
    openCoachDrawer,
  } = useFinance();

  const alertCount = snapshot.alerts.length;

  return (
    <header className="top-header">
      <div className="top-header-inner">
        {/* Left: Mobile drawer button + wordmark OR desktop section breadcrumb */}
        <div className="header-left">
          <button
            type="button"
            className="icon-circle-btn show-tablet-down"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
          >
            <Menu size={16} />
          </button>

          <button
            type="button"
            className="brand-btn show-tablet-down"
            onClick={() => setActiveTab('home')}
          >
            <span className="brand-mint">Ver</span>
            <span className="brand-white">dant</span>
          </button>

          <div className="header-breadcrumb">
            <span className="header-breadcrumb-title">{TAB_TITLES[activeTab]}</span>
            <span className="header-breadcrumb-sep" aria-hidden="true">/</span>
            <span className="header-breadcrumb-meta tabular-num">
              Dec {state.dayOfMonth}, 2026
            </span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="header-actions">
          <select
            id="currency-selector"
            aria-label="Display currency"
            className="select-pill"
            value={state.profile.currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
          >
            {CURRENCY_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>

          <button
            id="theme-toggle-btn"
            type="button"
            className="icon-circle-btn"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label="Toggle color theme"
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <button
            id="header-alerts-btn"
            type="button"
            className="icon-circle-btn"
            onClick={() => setAlertsDrawerOpen(true)}
            title="Bill Deadline Alerts"
            aria-label="Open bill alerts"
          >
            <Bell size={16} />
            {alertCount > 0 && <span className="bell-badge tabular-num">{alertCount}</span>}
          </button>

          <button
            id="header-ask-coach-btn"
            type="button"
            className="btn-pill-outline"
            onClick={() => openCoachDrawer()}
            title="Ask AI Coach"
            aria-label="Ask AI Coach"
          >
            <Sparkles size={14} />
            <span className="hide-mobile">Ask AI</span>
          </button>

          <button
            type="button"
            className="btn-pill-cta hide-mobile"
            style={{ padding: '0.48rem 0.9rem', fontSize: '0.78rem' }}
            onClick={() => setAddTxOpen(true)}
          >
            <Plus size={14} />
            <span>Record</span>
          </button>
        </div>
      </div>

      {/* Tablet & Mobile Horizontal Nav Strip */}
      <div className="mobile-nav-strip">
        <nav className="mobile-nav-inner" aria-label="Mobile navigation">
          {MOBILE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`mobile-nav-pill ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
              {tab.id === 'accounts' && alertCount > 0 ? ` (${alertCount})` : ''}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}
