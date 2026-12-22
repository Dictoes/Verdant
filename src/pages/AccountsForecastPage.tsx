import { RefreshCw, Split } from 'lucide-react';
import { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { BankLogo } from '../components/BankLogos/BankLogo';
import { BankCard } from '../components/Cards/BankCard';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getShortMonth(activeMonth: string): string {
  const [, m] = activeMonth.split('-');
  const idx = Math.max(0, Math.min(11, (Number.parseInt(m, 10) || 1) - 1));
  return SHORT_MONTHS[idx];
}

export function AccountsForecastPage() {
  const {
    state,
    snapshot,
    selectedAccountId,
    selectBankCard,
    reconcileAccounts,
    setConnectBankOpen,
    setPaydaySplitOpen,
    setScheduleBillOpen,
    markBillPaid,
    formatAmt,
  } = useFinance();

  const [syncing, setSyncing] = useState(false);
  const shortMonth = getShortMonth(state.activeMonth);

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
          <h1 className="page-title">Accounts &amp; Bills</h1>
          <p className="page-subtitle">
            {state.accounts.length} account{state.accounts.length === 1 ? '' : 's'} ·{' '}
            {unpaidBills.length} upcoming bill{unpaidBills.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="page-header-actions">
          {state.accounts.some((a) => a.accountType !== 'credit') && (
            <button
              id="accounts-split-payday-btn"
              type="button"
              className="btn-pill-dark"
              onClick={() => setPaydaySplitOpen(true)}
            >
              <Split size={14} />
              <span>Split Payday</span>
            </button>
          )}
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
      {state.accounts.length === 0 ? (
        <div className="empty-state-card">
          <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ink)' }}>
            No accounts yet
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', maxWidth: 380 }}>
            Click <strong>+ Connect Bank</strong> above to add BPI, MariBank, GoTyme, GCash, Maya, BDO, or Cash.
          </p>
        </div>
      ) : (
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
      )}

      {/* Unified Cashflow Forecast + Monthly Bill Deadlines */}
      <div className="split-12">
        <div className="surface-card col-span-6 stack-md">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div>
              <h2 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--ink)' }}>
                Cashflow Forecast
              </h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Upcoming bills, installments, and income
              </p>
            </div>
            <span className="status-pill positive tabular-num">
              End: {formatAmt(snapshot.endOfMonthProjectedCents, { compact: true })}
            </span>
          </div>

          <div className="table-wrap desktop-table-only">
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
                {snapshot.timeline.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: '1.8rem', color: 'var(--ink-muted)', fontSize: '0.8rem' }}>
                      No upcoming bills, installments, or payroll events scheduled yet.
                    </td>
                  </tr>
                ) : (
                  snapshot.timeline.map((ev) => (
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
                        {shortMonth} {ev.dueDay}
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
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mobile-feed-only mobile-feed-wrap">
            {snapshot.timeline.length === 0 ? (
              <div className="mobile-feed-empty">
                No upcoming bills, installments, or payroll events scheduled yet.
              </div>
            ) : (
              snapshot.timeline.map((ev) => (
                <div
                  key={ev.id}
                  className="mobile-feed-row"
                  style={{
                    background:
                      ev.kind === 'income'
                        ? 'var(--accent-soft)'
                        : ev.dueDay < state.dayOfMonth
                          ? 'var(--coral-soft)'
                          : undefined,
                  }}
                >
                  <div className="mobile-feed-left">
                    <div className="mobile-feed-title">{ev.name}</div>
                    <div className="mobile-feed-meta">
                      <span className="tabular-num">{shortMonth} {ev.dueDay}</span>
                      <span>·</span>
                      <BankLogo bankKey={ev.bankKey} variant="mini" />
                      <span>· {ev.meta}</span>
                    </div>
                  </div>
                  <div className="mobile-feed-right">
                    <span
                      className="mobile-feed-amount tabular-num"
                      style={{ color: ev.kind === 'income' ? 'var(--emerald)' : 'var(--ink)' }}
                    >
                      {formatAmt(ev.deltaCents, { showPlus: ev.kind === 'income' })}
                    </span>
                    <span className="mobile-feed-sub tabular-num">
                      Bal {formatAmt(ev.projectedBalanceCents, { compact: true })}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="surface-card col-span-6 stack-md">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div>
              <h2 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--ink)' }}>
                Monthly Bills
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
            {unpaidBills.length === 0 && (
              <div className="empty-state-card" style={{ minHeight: 140 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink)' }}>
                  No unpaid bills scheduled
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                  Add recurring rent, internet, or utility deadlines to get automated coverage alerts.
                </p>
              </div>
            )}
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
                        <span className="status-pill neutral tabular-num">{shortMonth} {bill.dueDay}</span>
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
                      {b.name} · Settled (Due {shortMonth} {b.dueDay})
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
