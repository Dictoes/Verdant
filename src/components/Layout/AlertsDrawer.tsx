import { X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';

export function AlertsDrawer() {
  const {
    state,
    snapshot,
    alertsDrawerOpen,
    setAlertsDrawerOpen,
    setScheduleBillOpen,
    setActiveTab,
    markBillPaid,
    transferBetweenAccounts,
    dismissAlert,
    openCoachDrawer,
    formatAmt,
    showToast,
  } = useFinance();

  if (!alertsDrawerOpen) return null;

  const alerts = snapshot.alerts;
  const primaryAcc = state.accounts[0];

  return (
    <>
      <div className="backdrop" onClick={() => setAlertsDrawerOpen(false)} />
      <aside className="drawer fade-in" aria-label="Bill Deadlines & Alerts">
        <div
          style={{
            padding: '1rem 1.25rem',
            borderBottom: '1px solid var(--border)',
            backgroundColor: 'var(--surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--ink)' }}>
                Bill Deadlines &amp; Alerts
              </span>
              <span className="status-pill critical tabular-num">{alerts.length} active</span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
              Dec {state.dayOfMonth}, 2026 · Automated balance coverage monitor
            </p>
          </div>
          <button
            id="close-alerts-drawer"
            type="button"
            onClick={() => setAlertsDrawerOpen(false)}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close alerts"
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          {alerts.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              All scheduled monthly bills are settled or fully funded.
            </div>
          ) : (
            alerts.map((alert) => {
              const pillClass =
                alert.severity === 'critical'
                  ? 'critical'
                  : alert.severity === 'warning'
                    ? 'warning'
                    : 'positive';
              return (
                <div
                  key={alert.id}
                  className="surface-card"
                  style={{
                    padding: '0.9rem',
                    borderColor:
                      alert.severity === 'critical'
                        ? 'var(--coral-border)'
                        : alert.severity === 'warning'
                          ? 'var(--amber-border)'
                          : 'var(--border)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      marginBottom: '0.4rem',
                    }}
                  >
                    <span className={`status-pill ${pillClass}`}>{alert.badge}</span>
                    <button
                      type="button"
                      onClick={() => dismissAlert(alert.id)}
                      style={{
                        background: 'transparent',
                        border: 0,
                        fontSize: '0.75rem',
                        color: 'var(--ink-muted)',
                      }}
                    >
                      Dismiss
                    </button>
                  </div>
                  <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ink)' }}>
                    {alert.title}
                  </div>
                  <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '0.3rem', lineHeight: 1.5 }}>
                    {alert.message}
                  </p>
                  <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {!alert.isShortfall ? (
                      <button
                        type="button"
                        className="btn-pill-cta"
                        style={{ padding: '0.4rem 0.9rem', fontSize: '0.75rem' }}
                        onClick={() => markBillPaid(alert.billId)}
                      >
                        Mark Paid ({formatAmt(alert.amountCents)})
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-pill-cta"
                        style={{ padding: '0.4rem 0.9rem', fontSize: '0.75rem' }}
                        onClick={() => {
                          if (primaryAcc && alert.accountId && primaryAcc.id !== alert.accountId) {
                            transferBetweenAccounts(primaryAcc.id, alert.accountId, 15000);
                            showToast(`Transferred ${formatAmt(15000, { compact: true })} from ${primaryAcc.institutionName}`);
                          }
                        }}
                      >
                        Transfer {formatAmt(15000, { compact: true })}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-pill-dark"
                      style={{ padding: '0.4rem 0.9rem', fontSize: '0.75rem' }}
                      onClick={() => {
                        setAlertsDrawerOpen(false);
                        openCoachDrawer('Check my upcoming bill deadlines and bank balances.');
                      }}
                    >
                      Ask Coach
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div
          style={{
            padding: '1rem',
            borderTop: '1px solid var(--border)',
            backgroundColor: 'var(--surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <button
            type="button"
            className="btn-pill-cta"
            onClick={() => {
              setAlertsDrawerOpen(false);
              setScheduleBillOpen(true);
            }}
          >
            + Schedule Monthly Bill
          </button>
          <button
            type="button"
            className="btn-pill-dark"
            onClick={() => {
              setAlertsDrawerOpen(false);
              setActiveTab('accounts');
            }}
          >
            Open Forecast
          </button>
        </div>
      </aside>
    </>
  );
}
