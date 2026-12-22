import { Bell, Compass, Eye, EyeOff, Menu, Moon, Sun } from 'lucide-react';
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
  archive: 'Archive',
  budgets: 'Budgets',
  goals: 'Goals & Debt',
  coach: 'AI Coach',
  settings: 'Settings',
};

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatHeaderDate(activeMonth: string, dayOfMonth: number): string {
  const [yStr, mStr] = activeMonth.split('-');
  const mIdx = Math.max(0, Math.min(11, (Number.parseInt(mStr, 10) || 1) - 1));
  return `${SHORT_MONTHS[mIdx]} ${dayOfMonth}, ${yStr}`;
}

export function HeaderNav({ onOpenMobileNav }: HeaderNavProps) {
  const {
    state,
    snapshot,
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    hideBalances,
    toggleHideBalances,
    setCurrency,
    setAlertsDrawerOpen,
    startGuide,
  } = useFinance();

  const alertCount = snapshot.alerts.length;

  return (
    <header className="top-header">
      <div className="top-header-inner">
        <div className="header-left">
          <button
            type="button"
            className="icon-circle-btn show-tablet-down"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
          >
            <Menu size={17} />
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
              {formatHeaderDate(state.activeMonth, state.dayOfMonth)}
            </span>
          </div>
        </div>

        <div className="header-actions">
          <div className="header-controls-group hide-mobile">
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
              id="header-guide-btn"
              type="button"
              className="header-guide-btn"
              onClick={startGuide}
              title="Open Guide"
              aria-label="Open Guide"
            >
              <Compass size={14} />
              <span>Guide</span>
            </button>
          </div>

          <div className="header-icon-group">
            <button
              id="header-privacy-btn"
              type="button"
              className={`icon-circle-btn ${hideBalances ? 'active' : ''}`}
              onClick={toggleHideBalances}
              title={hideBalances ? 'Show balances' : 'Hide balances'}
              aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
              aria-pressed={hideBalances}
            >
              {hideBalances ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>

            <button
              id="theme-toggle-btn"
              type="button"
              className="icon-circle-btn hide-mobile"
              onClick={(e) => toggleTheme(e)}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              aria-label="Toggle color theme"
            >
              <span key={theme} className="theme-icon-swap">
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </span>
            </button>

            <button
              id="header-alerts-btn"
              type="button"
              className="icon-circle-btn"
              onClick={() => setAlertsDrawerOpen(true)}
              title="Bill alerts"
              aria-label="Open bill alerts"
            >
              <Bell size={16} />
              {alertCount > 0 && <span className="bell-badge tabular-num">{alertCount}</span>}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
