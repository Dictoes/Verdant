import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Landmark,
  Plus,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { BankEmblem, BankLogo } from '../components/BankLogos/BankLogo';
import { BankCard } from '../components/Cards/BankCard';
import { CashFlowChart } from '../components/Charts/CashFlowChart';

export function HomePage() {
  const {
    state,
    snapshot,
    carouselIndex,
    selectedAccountId,
    rotateCarousel,
    selectBankCard,
    setActiveTab,
    setScheduleBillOpen,
    setConnectBankOpen,
    setAlertsDrawerOpen,
    setTxFilterAccountId,
    transferBetweenAccounts,
    openCoachDrawer,
    formatAmt,
    showToast,
  } = useFinance();

  const orderedAccounts = [
    ...state.accounts.slice(carouselIndex),
    ...state.accounts.slice(0, carouselIndex),
  ];

  const activeAcc =
    state.accounts.find((a) => a.id === selectedAccountId) ??
    orderedAccounts[0] ??
    state.accounts[0];
  const activeAccBills = state.bills.filter(
    (b) => b.isActive && b.accountId === activeAcc.id && b.lastPaidMonth !== state.activeMonth,
  );
  const activeAccBillsSum = activeAccBills.reduce((s, b) => s + b.amountCents, 0);
  const activeShort =
    activeAcc.accountType !== 'credit' && activeAccBillsSum > activeAcc.balanceCents;
  const activeInsights = state.insights.filter((i) => i.status === 'active');
  const primaryAcc = state.accounts[0];
  const recentTransactions = state.transactions.slice(0, 5);
  const runwayPct = Math.min(100, Math.round((snapshot.emergencyRunwayMonths / 6) * 100));

  return (
    <div className="stack-lg fade-in">
      {/* Executive Clean Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Financial Overview</h1>
          <p className="page-subtitle">
            December 2026 · {state.accounts.length} mirrored bank accounts · Zero bank passwords required
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            id="hero-connect-bank"
            type="button"
            className="btn-pill-dark"
            onClick={() => setConnectBankOpen(true)}
          >
            <Plus size={14} />
            <span>Connect Bank</span>
          </button>
          <button
            id="hero-schedule-bill"
            type="button"
            className="btn-pill-dark"
            onClick={() => setScheduleBillOpen(true)}
          >
            + Schedule Bill
          </button>
          <button
            id="hero-explore-forecast"
            type="button"
            className="btn-pill-cta"
            onClick={() => setActiveTab('accounts')}
          >
            <span>Forecast &amp; Bills</span>
            <ArrowUpRight size={15} />
          </button>
        </div>
      </div>

      {/* Slim Bill Deadline Banner */}
      {snapshot.alerts.length > 0 && (
        <div
          style={{
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--coral-border)',
            background: 'var(--coral-soft)',
            padding: '0.82rem 1.15rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              fontSize: '0.83rem',
              color: 'var(--coral-text)',
            }}
          >
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            <span>
              <strong>
                {snapshot.alerts.length} active bill alert{snapshot.alerts.length > 1 ? 's' : ''}:
              </strong>{' '}
              {snapshot.alerts[0].title}
              {snapshot.alerts.length > 1
                ? ` + ${snapshot.alerts.length - 1} more notice(s).`
                : '.'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexShrink: 0 }}>
            <button
              type="button"
              className="btn-pill-dark"
              style={{ padding: '0.38rem 0.85rem', fontSize: '0.76rem' }}
              onClick={() => setAlertsDrawerOpen(true)}
            >
              Inspect Alerts
            </button>
            <button
              type="button"
              className="btn-pill-cta"
              style={{ padding: '0.38rem 0.85rem', fontSize: '0.76rem' }}
              onClick={() => setActiveTab('accounts')}
            >
              Pay / Forecast
            </button>
          </div>
        </div>
      )}

      {/* 4 Clean KPI Cards */}
      <section className="cards-4col">
        <div className="surface-card">
          <div className="kpi-label">
            <span>Total Liquid Cash</span>
            <Wallet size={15} style={{ color: 'var(--ink-faint)' }} />
          </div>
          <div className="kpi-value tabular-num">{formatAmt(snapshot.liquidCashCents)}</div>
          <div className="kpi-meta" style={{ justifyContent: 'space-between' }}>
            <span className="status-pill positive tabular-num">
              Dec 31: {formatAmt(snapshot.endOfMonthProjectedCents, { compact: true })}
            </span>
            <div className="avatar-stack">
              {state.accounts.slice(0, 4).map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  title={`${acc.institutionName} (${formatAmt(acc.balanceCents)})`}
                  className="avatar-stack-item"
                  onClick={() => selectBankCard(acc.id)}
                >
                  <BankEmblem bankKey={acc.bankKey} size={22} />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="surface-card">
          <div className="kpi-label">
            <span>Safe to Spend</span>
            <Sparkles size={15} style={{ color: 'var(--accent-mid)' }} />
          </div>
          <div className="kpi-value tabular-num" style={{ color: 'var(--accent-mid)' }}>
            {formatAmt(snapshot.safeToSpendCents)}
          </div>
          <div className="kpi-meta tabular-num">
            <span>Net Flow:</span>
            <strong style={{ color: 'var(--ink)' }}>
              {formatAmt(snapshot.netCashFlowCents, { showPlus: true, compact: true })}
            </strong>
          </div>
        </div>

        <div className="surface-card">
          <div className="kpi-label">
            <span>Upcoming Commitments</span>
            <Landmark size={15} style={{ color: 'var(--ink-faint)' }} />
          </div>
          <div className="kpi-value tabular-num">
            {formatAmt(snapshot.unpaidBillsCents + snapshot.unpaidInstallmentsCents)}
          </div>
          <div className="kpi-meta">
            <span className={`status-pill ${snapshot.alerts.length ? 'critical' : 'positive'}`}>
              {snapshot.alerts.length
                ? `${snapshot.alerts.length} deadline alert(s)`
                : 'All deadlines covered'}
            </span>
          </div>
        </div>

        <div className="surface-card">
          <div className="kpi-label">
            <span>Emergency Runway</span>
            <ShieldCheck size={15} style={{ color: 'var(--ink-faint)' }} />
          </div>
          <div className="kpi-value tabular-num">
            {snapshot.emergencyRunwayMonths.toFixed(1)}{' '}
            <span style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--ink-muted)' }}>
              months
            </span>
          </div>
          <div className="progress-track" style={{ height: 5, marginTop: '0.55rem' }}>
            <div
              className="progress-fill"
              style={{ width: `${runwayPct}%`, backgroundColor: 'var(--chart-income)' }}
            />
          </div>
          <div className="kpi-meta tabular-num" style={{ marginTop: '0.4rem' }}>
            <span>{formatAmt(snapshot.emergencyCurrentCents, { compact: true })} saved in Maya</span>
          </div>
        </div>
      </section>

      {/* Row 2: Cash Flow Chart + Mirrored Bank Cards Widget */}
      <section className="split-12">
        <div className="col-span-7">
          <CashFlowChart />
        </div>

        <div className="surface-card col-span-5 stack-sm">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <div>
              <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink)' }}>
                Mirrored Accounts
              </h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                {state.accounts.length} active cards &amp; wallets
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <button
                id="carousel-prev"
                type="button"
                className="carousel-btn-prev"
                onClick={() => rotateCarousel(-1)}
                aria-label="Previous bank card"
              >
                <ArrowLeft size={14} />
              </button>
              <button
                id="carousel-next"
                type="button"
                className="carousel-btn-next"
                onClick={() => rotateCarousel(1)}
                aria-label="Next bank card"
              >
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                className="btn-text-link"
                style={{ marginLeft: '0.35rem' }}
                onClick={() => setActiveTab('accounts')}
              >
                All {state.accounts.length}
              </button>
            </div>
          </div>

          <BankCard account={activeAcc} selected onSelect={selectBankCard} />

          {/* 1-Click Bank Logo Selector Strip */}
          <div className="bank-strip-scroll" aria-label="Select mirrored bank account">
            {state.accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                className={`bank-strip-pill ${acc.id === activeAcc.id ? 'active' : ''}`}
                onClick={() => selectBankCard(acc.id)}
              >
                <BankEmblem bankKey={acc.bankKey} size={17} />
                <span>{acc.institutionName}</span>
              </button>
            ))}
          </div>

          {/* Flat Selected Account Summary Footer */}
          <div
            style={{
              paddingTop: '0.65rem',
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <div style={{ fontSize: '0.78rem', minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--ink)' }}>
                {activeAcc.accountName} · •••• {activeAcc.last4}
              </div>
              <div
                className="tabular-num"
                style={{ color: activeShort ? 'var(--coral-text)' : 'var(--ink-muted)', marginTop: '0.1rem' }}
              >
                {activeShort
                  ? `Needs ${formatAmt(activeAccBillsSum - activeAcc.balanceCents)} for upcoming bills`
                  : `${activeAccBills.length} scheduled bill(s) covered (${formatAmt(activeAccBillsSum, { compact: true })})`}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
              {activeShort && primaryAcc && primaryAcc.id !== activeAcc.id && (
                <button
                  type="button"
                  className="btn-pill-cta"
                  style={{ padding: '0.35rem 0.72rem', fontSize: '0.73rem' }}
                  onClick={() => {
                    transferBetweenAccounts(primaryAcc.id, activeAcc.id, 15000);
                    showToast(
                      `Transferred ${formatAmt(15000, { compact: true })} to ${activeAcc.institutionName}`,
                    );
                  }}
                >
                  Top up {formatAmt(15000, { compact: true })}
                </button>
              )}
              <button
                type="button"
                className="btn-pill-dark"
                style={{ padding: '0.35rem 0.72rem', fontSize: '0.73rem' }}
                onClick={() => {
                  setTxFilterAccountId(activeAcc.id);
                  setActiveTab('ledger');
                }}
              >
                View Ledger
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Row 3: Recent Transactions + AI Coach Highlights */}
      <section className="split-12">
        <div className="surface-card col-span-7 stack-sm">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <div>
              <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink)' }}>
                Recent Transactions
              </h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Latest mirrored activity across your accounts
              </p>
            </div>
            <button
              type="button"
              className="btn-text-link"
              onClick={() => {
                setTxFilterAccountId('All');
                setActiveTab('ledger');
              }}
            >
              View all <ArrowRight size={13} />
            </button>
          </div>

          <div className="table-wrap" style={{ border: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Merchant</th>
                  <th>Account</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentTransactions.map((tx) => {
                  const acc =
                    state.accounts.find((a) => a.id === tx.accountId) ?? state.accounts[0];
                  return (
                    <tr key={tx.id}>
                      <td style={{ fontWeight: 500, color: 'var(--ink)' }}>{tx.merchant}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {acc && <BankLogo bankKey={acc.bankKey} variant="mini" />}
                      </td>
                      <td>
                        <span className="status-pill neutral">{tx.categoryName}</span>
                      </td>
                      <td className="tabular-num" style={{ color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                        {tx.occurredOn}
                      </td>
                      <td
                        className="tabular-num"
                        style={{
                          textAlign: 'right',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          color: tx.type === 'income' ? 'var(--emerald)' : 'var(--ink)',
                        }}
                      >
                        {tx.type === 'income'
                          ? formatAmt(tx.amountCents, { showPlus: true })
                          : formatAmt(-tx.amountCents)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="surface-card col-span-5 stack-sm">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <div>
              <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink)' }}>
                AI Financial Coach
              </h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Grounded insights from your live ledger
              </p>
            </div>
            <button
              type="button"
              className="btn-text-link"
              onClick={() => setActiveTab('coach')}
            >
              Open Coach <ArrowRight size={13} />
            </button>
          </div>

          <div>
            {activeInsights.slice(0, 3).map((ins) => (
              <div key={ins.id} className="list-divider-row">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    marginBottom: '0.35rem',
                  }}
                >
                  <span
                    className={`status-pill ${
                      ins.severity === 'critical'
                        ? 'critical'
                        : ins.severity === 'warning'
                          ? 'warning'
                          : 'positive'
                    }`}
                  >
                    {ins.severity === 'critical'
                      ? 'Urgent'
                      : ins.severity === 'warning'
                        ? 'Watch'
                        : 'Opportunity'}
                  </span>
                  <button
                    type="button"
                    className="btn-text-link"
                    onClick={() => openCoachDrawer(ins.suggestedPrompt)}
                  >
                    Ask <ArrowRight size={12} />
                  </button>
                </div>
                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink)' }}>
                  {ins.title}
                </div>
                <p
                  style={{
                    fontSize: '0.77rem',
                    color: 'var(--ink-muted)',
                    marginTop: '0.22rem',
                    lineHeight: 1.5,
                  }}
                >
                  {ins.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
