import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { BankLogo } from '../components/BankLogos/BankLogo';
import { BankCard } from '../components/Cards/BankCard';

export function AccountsForecastPage() {
  const {
    state,
    snapshot,
    selectedAccountId,
    selectBankCard,
    reconcileAccounts,
    setConnectBankOpen,
    setScheduleBillOpen,
    markBillPaid,
    formatAmt,
  } = useFinance();

  const [syncing, setSyncing] = useState(false);

  const unpaidBills = state.bills
    .filter((b) => b.isActive && b.lastPaidMonth !== state.activeMonth)
    .sort((a, b) => a.dueDay - b.dueDay);

  const paidBills = state.bills.filter(
    (b) => b.isActive && b.lastPaidMonth === state.activeMonth,
  );

  const handleSync = () => {
    setSyncing(true);
    window.setTimeout(() => {
      reconcileAccounts();
      setSyncing(false);
    }, 550);
  };

  return (
    <div className="stack-lg fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Accounts, Bill Deadlines &amp; Forecast</h1>
          <p className="page-subtitle">
            Liquid Cash:{' '}
            <strong className="tabular-num" style={{ color: 'var(--ink)' }}>
              {formatAmt(snapshot.liquidCashCents)}
            </strong>{' '}
            · Projected Dec 31:{' '}
            <strong className="tabular-num" style={{ color: 'var(--accent-mid)' }}>
              {formatAmt(snapshot.endOfMonthProjectedCents)}
            </strong>
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            id="sync-balances-btn"
            type="button"
            className="btn-pill-dark"
            onClick={handleSync}
          >
            <RefreshCw size={14} className={syncing ? 'spin-slow' : ''} />
            <span>{syncing ? 'Syncing...' : 'Sync Balances'}</span>
          </button>
          <button
            id="accounts-connect-bank-btn"
            type="button"
            className="btn-pill-cta"
            onClick={() => setConnectBankOpen(true)}
          >
            + Connect Bank
          </button>
        </div>
      </div>

      {/* All Branded Bank Cards */}
      <div className="bank-cards-grid">
        {state.accounts.map((acc) => (
          <BankCard
            key={acc.id}
            account={acc}
            selected={acc.id === selectedAccountId}
            onSelect={selectBankCard}
          />
        ))}
      </div>

      {/* Unified Cashflow Forecast + Monthly Bill Deadlines */}
      <div className="split-12">
        <div className="surface-card col-span-6 stack-md">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div>
              <h2 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--ink)' }}>
                Unified Cashflow Forecast
              </h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Bills, 0% installments &amp; payroll on one running timeline
              </p>
            </div>
            <span className="status-pill positive tabular-num">
              End: {formatAmt(snapshot.endOfMonthProjectedCents, { compact: true })}
            </span>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Event &amp; Bank</th>
                  <th style={{ textAlign: 'right' }}>Delta</th>
                  <th style={{ textAlign: 'right' }}>Proj. Cash</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.timeline.map((ev) => (
                  <tr
                    key={ev.id}
                    style={{
                      background:
                        ev.kind === 'income'
                          ? 'var(--accent-soft)'
                          : ev.dueDay < state.dayOfMonth
                            ? 'var(--coral-soft)'
                            : undefined,
                    }}
                  >
                    <td className="tabular-num" style={{ color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                      Dec {ev.dueDay}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500, color: 'var(--ink)' }}>{ev.name}</div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          marginTop: '0.2rem',
                          fontSize: '0.72rem',
                          color: 'var(--ink-muted)',
                        }}
                      >
                        <BankLogo bankKey={ev.bankKey} variant="mini" />
                        <span>· {ev.meta}</span>
                      </div>
                    </td>
                    <td
                      className="tabular-num"
                      style={{
                        textAlign: 'right',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        color: ev.kind === 'income' ? 'var(--emerald)' : 'var(--ink)',
                      }}
                    >
                      {formatAmt(ev.deltaCents, { showPlus: ev.kind === 'income' })}
                    </td>
                    <td
                      className="tabular-num"
                      style={{ textAlign: 'right', color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}
                    >
                      {formatAmt(ev.projectedBalanceCents, { compact: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="surface-card col-span-6 stack-md">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div>
              <h2 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--ink)' }}>
                Monthly Bill Deadlines &amp; Alerts
              </h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Unpaid remaining:{' '}
                <strong className="tabular-num" style={{ color: 'var(--ink)' }}>
                  {formatAmt(snapshot.unpaidBillsCents)}
                </strong>
              </p>
            </div>
            <button
              id="accounts-schedule-bill-btn"
              type="button"
              className="btn-pill-dark"
              style={{ padding: '0.42rem 0.85rem', fontSize: '0.75rem' }}
              onClick={() => setScheduleBillOpen(true)}
            >
              + Schedule Bill
            </button>
          </div>

          <div className="stack-sm">
            {unpaidBills.map((bill) => {
              const acc = state.accounts.find((a) => a.id === bill.accountId) ?? state.accounts[0];
              const diff = bill.dueDay - state.dayOfMonth;
              const isOverdue = diff < 0;
              const isSoon = diff >= 0 && diff <= bill.remindDaysBefore;
              const isLowBal = acc && acc.accountType !== 'credit' && acc.balanceCents < bill.amountCents;

              return (
                <div
                  key={bill.id}
                  className="sub-card"
                  style={{
                    borderColor: isOverdue ? 'var(--coral-border)' : 'var(--border)',
                    background: isOverdue ? 'var(--coral-soft)' : 'var(--surface-elevated)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink)' }}>
                        {bill.name}
                      </span>
                      {isOverdue ? (
                        <span className="status-pill critical">Overdue {Math.abs(diff)}d</span>
                      ) : isSoon ? (
                        <span className="status-pill warning">
                          {diff === 0 ? 'Due Today' : diff === 1 ? 'Tomorrow' : `In ${diff}d`}
                        </span>
                      ) : (
                        <span className="status-pill neutral tabular-num">Dec {bill.dueDay}</span>
                      )}
                      {isLowBal && <span className="status-pill solid-danger">Low Balance</span>}
                    </div>
                    {acc && (
                      <div
                        className="tabular-num"
                        style={{
                          marginTop: '0.35rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          fontSize: '0.74rem',
                          color: 'var(--ink-muted)',
                        }}
                      >
                        <BankLogo bankKey={acc.bankKey} variant="mini" />
                        <span>
                          •••• {acc.last4} · Alert {bill.remindDaysBefore}d before
                        </span>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
                    <span className="tabular-num" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ink)' }}>
                      {formatAmt(bill.amountCents)}
                    </span>
                    <button
                      id={`pay-bill-${bill.id}`}
                      type="button"
                      className="btn-pill-cta"
                      style={{ padding: '0.38rem 0.85rem', fontSize: '0.75rem' }}
                      onClick={() => markBillPaid(bill.id)}
                    >
                      Mark Paid
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {paidBills.length > 0 && (
            <div style={{ paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
              <div
                style={{
                  fontSize: '0.69rem',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--ink-faint)',
                  marginBottom: '0.5rem',
                }}
              >
                Settled This Month ({paidBills.length})
              </div>
              <div className="stack-sm">
                {paidBills.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      padding: '0.55rem 0.85rem',
                      borderRadius: 10,
                      background: 'var(--accent-soft)',
                      border: '1px solid var(--accent-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.78rem',
                      color: 'var(--accent)',
                    }}
                  >
                    <span>
                      {b.name} · Settled (Due Dec {b.dueDay})
                    </span>
                    <span className="tabular-num" style={{ fontWeight: 600 }}>
                      {formatAmt(b.amountCents)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
