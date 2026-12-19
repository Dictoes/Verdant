import {
  Landmark,
  LayoutGrid,
  PieChart,
  ReceiptText,
  Settings,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useFinance, type NavTab } from '../../context/FinanceContext';

interface SidebarNavProps {
  mobileOpen: boolean;
  onClose: () => void;
}

const PRIMARY_ITEMS: { id: NavTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'home', label: 'Overview', icon: LayoutGrid },
  { id: 'accounts', label: 'Accounts & Bills', icon: Landmark },
  { id: 'ledger', label: 'Transactions', icon: ReceiptText },
  { id: 'budgets', label: 'Budgets', icon: PieChart },
  { id: 'goals', label: 'Goals & Debt', icon: Target },
];

const INTELLIGENCE_ITEMS: { id: NavTab; label: string; icon: typeof Sparkles }[] = [
  { id: 'coach', label: 'AI Coach', icon: Sparkles },
];

const WORKSPACE_ITEMS: { id: NavTab; label: string; icon: typeof Settings }[] = [
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function SidebarNav({ mobileOpen, onClose }: SidebarNavProps) {
  const {
    state,
    snapshot,
    activeTab,
    setActiveTab,
    mode,
    userEmail,
    setAuthModalOpen,
    formatAmt,
  } = useFinance();

  const alertCount = snapshot.alerts.length;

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
        {/* Brand Header */}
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

        {/* Grouped Navigation */}
        <nav className="sidebar-nav" aria-label="Workspace sections">
          <div className="sidebar-group">
            <div className="sidebar-section-label">Overview &amp; Money</div>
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
            <div className="sidebar-section-label">Intelligence</div>
            {INTELLIGENCE_ITEMS.map(({ id, label, icon: Icon }) => (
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
            <div className="sidebar-section-label">Workspace</div>
            {WORKSPACE_ITEMS.map(({ id, label, icon: Icon }) => (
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
        </nav>

        {/* Footer Mirrored Cash & Sandbox Status Card */}
        <div className="sidebar-footer-card">
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--ink-muted)' }}>
              Total Mirrored Cash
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
            <div style={{ fontSize: '0.7rem', color: 'var(--ink-faint)', marginTop: '0.1rem' }}>
              {state.accounts.length} mirrored accounts · Private
            </div>
          </div>

          <button
            id="header-auth-btn"
            type="button"
            className="btn-pill-dark"
            style={{ width: '100%', padding: '0.42rem 0.7rem', fontSize: '0.74rem' }}
            onClick={() => {
              setAuthModalOpen(true);
              onClose();
            }}
          >
            {mode === 'supabase' && userEmail ? userEmail.split('@')[0] : 'Sandbox Mode'}
          </button>
        </div>
      </aside>
    </>
  );
}
