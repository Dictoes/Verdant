const MENU_WIDTHS = ['64%', '74%', '56%', '68%', '60%'];
const ACCOUNT_WIDTHS = ['58%', '46%'];
const CHART_HEIGHTS = ['42%', '74%', '58%', '90%', '66%', '82%'];
const TX_ROWS = [
  { title: '46%', meta: '28%', amt: '68px' },
  { title: '38%', meta: '34%', amt: '56px' },
  { title: '52%', meta: '24%', amt: '72px' },
  { title: '42%', meta: '30%', amt: '62px' },
];

export function WorkspaceSkeleton() {
  return (
    <div
      className="app-shell workspace-skeleton"
      role="status"
      aria-label="Loading private workspace"
    >
      <span className="sr-only">Loading Verdant...</span>

      {/* Desktop Sidebar Skeleton */}
      <aside className="sidebar" aria-hidden="true">
        <div className="sidebar-top-row">
          <div className="sidebar-brand">
            <span className="sidebar-brand-mark">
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
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-group">
            <div className="sidebar-section-label">Menu</div>
            {MENU_WIDTHS.map((width, idx) => (
              <div key={idx} className={`skeleton-nav-row ${idx === 0 ? 'active' : ''}`}>
                <span className="sk-bone sk-icon-dot" />
                <span className="sk-bone sk-line-sm" style={{ width }} />
              </div>
            ))}
          </div>

          <div className="sidebar-group">
            <div className="sidebar-section-label">Account</div>
            {ACCOUNT_WIDTHS.map((width, idx) => (
              <div key={idx} className="skeleton-nav-row">
                <span className="sk-bone sk-icon-dot" />
                <span className="sk-bone sk-line-sm" style={{ width }} />
              </div>
            ))}
          </div>
        </nav>

        <div className="skeleton-sidebar-footer">
          <div className="skeleton-cash-card">
            <span className="sk-bone" style={{ width: '48%', height: 10 }} />
            <span className="sk-bone" style={{ width: '76%', height: 18, marginTop: 8 }} />
            <span className="sk-bone" style={{ width: '58%', height: 10, marginTop: 6 }} />
          </div>
          <div className="skeleton-user-row">
            <span className="sk-bone sk-circle" style={{ width: 28, height: 28 }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span className="sk-bone" style={{ width: '68%', height: 11 }} />
              <span className="sk-bone" style={{ width: '46%', height: 9 }} />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="app-main-column" aria-hidden="true">
        {/* Top Header Skeleton */}
        <header className="top-header">
          <div className="container-xl top-header-inner">
            <div className="header-left">
              <div className="skeleton-mobile-brand">
                <span className="sidebar-brand-mark">
                  <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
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
              </div>
              <div className="sk-bone sk-pill skeleton-quicklog" />
            </div>

            <div className="header-actions">
              <span className="sk-bone sk-pill" style={{ width: 64, height: 32 }} />
              <span className="sk-bone sk-pill" style={{ width: 72, height: 32 }} />
              <span className="sk-bone sk-circle" style={{ width: 32, height: 32 }} />
              <span className="sk-bone sk-circle" style={{ width: 32, height: 32 }} />
            </div>
          </div>
        </header>

        {/* Main Dashboard Skeleton */}
        <main className="main-content skeleton-main-content">
          <div className="stack-lg">
            {/* Page Header */}
            <div className="page-header">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span className="sk-bone" style={{ width: 150, height: 28, borderRadius: 10 }} />
                <span className="sk-bone" style={{ width: 196, height: 14 }} />
              </div>

              <div className="page-header-actions">
                <span className="sk-bone sk-pill" style={{ width: 128, height: 36 }} />
                <span className="sk-bone sk-pill" style={{ width: 120, height: 36 }} />
              </div>
            </div>

            {/* 4 KPI Cards */}
            <section className="cards-4col">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="surface-card skeleton-kpi-card">
                  <div className="skeleton-row-between">
                    <span className="sk-bone" style={{ width: '54%', height: 12 }} />
                    <span className="sk-bone sk-circle" style={{ width: 18, height: 18 }} />
                  </div>
                  <span className="sk-bone" style={{ width: '68%', height: 28, borderRadius: 9 }} />
                  {idx === 3 ? (
                    <span className="sk-bone sk-pill" style={{ width: '100%', height: 6 }} />
                  ) : (
                    <div className="skeleton-row-between">
                      <span className="sk-bone sk-pill" style={{ width: '58%', height: 20 }} />
                      {idx === 0 && (
                        <div style={{ display: 'flex', gap: 4 }}>
                          <span className="sk-bone sk-circle" style={{ width: 20, height: 20 }} />
                          <span className="sk-bone sk-circle" style={{ width: 20, height: 20 }} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </section>

            {/* 2-Column Hero Grid: Bank Card & Chart */}
            <section className="skeleton-hero-grid">
              <div className="surface-card skeleton-panel">
                <div className="skeleton-row-between">
                  <span className="sk-bone" style={{ width: 128, height: 16 }} />
                  <span className="sk-bone sk-pill" style={{ width: 72, height: 22 }} />
                </div>

                <div className="skeleton-bank-card">
                  <div className="skeleton-row-between">
                    <span className="sk-bone sk-pill" style={{ width: 74, height: 22 }} />
                    <span className="sk-bone" style={{ width: 46, height: 14 }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <span className="sk-bone" style={{ width: 64, height: 10 }} />
                    <span className="sk-bone" style={{ width: 156, height: 26, borderRadius: 8 }} />
                  </div>
                  <div className="skeleton-row-between">
                    <span className="sk-bone" style={{ width: 112, height: 12 }} />
                    <span className="sk-bone sk-circle" style={{ width: 22, height: 22 }} />
                  </div>
                </div>

                <div className="skeleton-strip-pills">
                  <span className="sk-bone sk-pill" style={{ width: 88, height: 28 }} />
                  <span className="sk-bone sk-pill" style={{ width: 76, height: 28 }} />
                  <span className="sk-bone sk-pill" style={{ width: 82, height: 28 }} />
                </div>
              </div>

              <div className="surface-card skeleton-panel">
                <div className="skeleton-row-between">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span className="sk-bone" style={{ width: 142, height: 16 }} />
                    <span className="sk-bone" style={{ width: 104, height: 11 }} />
                  </div>
                  <span className="sk-bone sk-pill" style={{ width: 66, height: 22 }} />
                </div>

                <div className="skeleton-chart-bars">
                  {CHART_HEIGHTS.map((height, idx) => (
                    <div key={idx} className="skeleton-bar-col">
                      <span className="sk-bone skeleton-bar" style={{ height }} />
                      <span className="sk-bone" style={{ width: 24, height: 9 }} />
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 16 }}>
                  <span className="sk-bone" style={{ width: 72, height: 11 }} />
                  <span className="sk-bone" style={{ width: 84, height: 11 }} />
                </div>
              </div>
            </section>

            {/* Recent Activity Card */}
            <section className="surface-card skeleton-panel">
              <div className="skeleton-row-between">
                <span className="sk-bone" style={{ width: 138, height: 16 }} />
                <span className="sk-bone sk-pill" style={{ width: 76, height: 24 }} />
              </div>

              <div className="skeleton-tx-list">
                {TX_ROWS.map((row, idx) => (
                  <div key={idx} className="skeleton-tx-row">
                    <div className="skeleton-tx-left">
                      <span className="sk-bone sk-circle" style={{ width: 34, height: 34 }} />
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <span className="sk-bone" style={{ width: row.title, height: 13 }} />
                        <span className="sk-bone" style={{ width: row.meta, height: 10 }} />
                      </div>
                    </div>
                    <span className="sk-bone" style={{ width: row.amt, height: 14, flexShrink: 0 }} />
                  </div>
                ))}
              </div>
            </section>
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav Skeleton */}
      <div className="skeleton-mobile-bar" aria-hidden="true">
        <div className="skeleton-mobile-slot">
          <span className="sk-bone sk-circle" style={{ width: 20, height: 20 }} />
          <span className="sk-bone" style={{ width: 32, height: 8 }} />
        </div>
        <div className="skeleton-mobile-slot">
          <span className="sk-bone sk-circle" style={{ width: 20, height: 20 }} />
          <span className="sk-bone" style={{ width: 32, height: 8 }} />
        </div>
        <div className="skeleton-mobile-deck" />
        <div className="skeleton-mobile-slot">
          <span className="sk-bone sk-circle" style={{ width: 20, height: 20 }} />
          <span className="sk-bone" style={{ width: 32, height: 8 }} />
        </div>
        <div className="skeleton-mobile-slot">
          <span className="sk-bone sk-circle" style={{ width: 20, height: 20 }} />
          <span className="sk-bone" style={{ width: 32, height: 8 }} />
        </div>
      </div>
    </div>
  );
}
