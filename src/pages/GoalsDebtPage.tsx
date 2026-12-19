import { useMemo, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { simulateDebtPayoff } from '../engine/financeEngine';
import type { DebtStrategy } from '../engine/types';
import { DebtPayoffChart } from '../components/Charts/DebtPayoffChart';

export function GoalsDebtPage() {
  const {
    state,
    snapshot,
    contributeGoal,
    payInstallment,
    collectReceivable,
    formatAmt,
  } = useFinance();

  const [strategy, setStrategy] = useState<DebtStrategy>('avalanche');
  const [extraMonthlyCents, setExtraMonthlyCents] = useState(25000);

  const avalanche = useMemo(
    () => simulateDebtPayoff(state.debts, extraMonthlyCents, 'avalanche'),
    [state.debts, extraMonthlyCents],
  );
  const snowball = useMemo(
    () => simulateDebtPayoff(state.debts, extraMonthlyCents, 'snowball'),
    [state.debts, extraMonthlyCents],
  );
  const minOnly = useMemo(
    () => simulateDebtPayoff(state.debts, 0, 'avalanche'),
    [state.debts],
  );

  const activeSim = strategy === 'avalanche' ? avalanche : snowball;
  const maxDebtCents = state.debts.reduce((s, d) => s + d.balanceCents, 0);
  const interestSaved = Math.max(0, minOnly.totalInterestCents - activeSim.totalInterestCents);
  const monthsSaved = Math.max(0, minOnly.months - activeSim.months);

  return (
    <div className="stack-lg fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Goals, Debt, Installments &amp; Lending</h1>
          <p className="page-subtitle">
            Track savings targets, 0% installment plans, receivables, and debt payoff strategies
          </p>
        </div>
      </div>

      {/* Installments + Money Owed to You */}
      <div className="split-12">
        <div className="surface-card col-span-6 stack-sm">
          <div>
            <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink)' }}>
              Active 0% Installments
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Auto-included in your Cashflow Forecast Timeline
            </p>
          </div>

          {state.installments.map((inst) => {
            const pct = Math.round((inst.paidMonths / inst.totalMonths) * 100);
            const rem = (inst.totalMonths - inst.paidMonths) * inst.monthlyCents;
            const isPaidThisMonth = inst.lastPaidMonth === state.activeMonth;
            return (
              <div key={inst.id} className="sub-card stack-sm">
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <div>
                    <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink)' }}>
                      {inst.name}
                    </div>
                    <div className="tabular-num" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                      Due Dec {inst.dueDay} · {inst.paidMonths}/{inst.totalMonths} paid (
                      {formatAmt(rem, { compact: true })} left)
                    </div>
                  </div>
                  <button
                    type="button"
                    className={isPaidThisMonth ? 'btn-pill-dark' : 'btn-pill-cta'}
                    disabled={isPaidThisMonth}
                    style={{ padding: '0.38rem 0.85rem', fontSize: '0.75rem', flexShrink: 0 }}
                    onClick={() => payInstallment(inst.id)}
                  >
                    {isPaidThisMonth ? 'Paid Dec' : `Pay ${formatAmt(inst.monthlyCents, { compact: true })}`}
                  </button>
                </div>
                <div className="progress-track" style={{ height: 6 }}>
                  <div
                    className="progress-fill"
                    style={{ width: `${pct}%`, backgroundColor: 'var(--chart-income)' }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="surface-card col-span-6 stack-sm">
          <div>
            <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink)' }}>
              Money Owed to You (Lending)
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Pending collections:{' '}
              <strong className="tabular-num" style={{ color: 'var(--accent-mid)' }}>
                {formatAmt(snapshot.owedToMeCents)}
              </strong>
            </p>
          </div>

          {state.receivables.map((r) => (
            <div
              key={r.id}
              className="sub-card"
              style={{
                borderColor: r.collected ? 'var(--accent-border)' : 'var(--border)',
                background: r.collected ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink)' }}>
                  {r.person}{' '}
                  <span style={{ fontWeight: 400, fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    · {r.note}
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                  {r.collected ? 'Collected & deposited to BPI' : r.dueLabel}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
                <span
                  className="tabular-num"
                  style={{
                    fontWeight: 600,
                    fontSize: '0.875rem',
                    color: r.collected ? 'var(--accent-mid)' : 'var(--ink)',
                    textDecoration: r.collected ? 'line-through' : 'none',
                  }}
                >
                  {formatAmt(r.amountCents)}
                </span>
                {r.collected ? (
                  <span className="status-pill positive">Collected</span>
                ) : (
                  <button
                    type="button"
                    className="btn-pill-cta"
                    style={{ padding: '0.35rem 0.85rem', fontSize: '0.75rem' }}
                    onClick={() => collectReceivable(r.id)}
                  >
                    Collect
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Savings Goals */}
      <div className="cards-3col">
        {state.goals.map((g) => {
          const pct = Math.min(100, Math.round((g.currentCents / g.targetCents) * 100));
          return (
            <div
              key={g.id}
              className="surface-card"
              style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ink)' }}>
                    {g.name}
                  </span>
                  <span className="status-pill positive tabular-num">{pct}%</span>
                </div>
                <div className="tabular-num" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--ink)', marginTop: '0.45rem' }}>
                  {formatAmt(g.currentCents, { compact: true })}{' '}
                  <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--ink-muted)' }}>
                    of {formatAmt(g.targetCents, { compact: true })}
                  </span>
                </div>
                <div className="progress-track" style={{ height: 6, marginTop: '0.65rem' }}>
                  <div
                    className="progress-fill"
                    style={{ width: `${pct}%`, backgroundColor: 'var(--chart-income)' }}
                  />
                </div>
                <div className="tabular-num" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '0.5rem' }}>
                  {formatAmt(g.monthlyContributionCents, { compact: true })}/mo · Target {g.targetDate}
                </div>
              </div>

              <button
                type="button"
                className="btn-pill-dark"
                style={{ width: '100%', marginTop: '0.9rem', fontSize: '0.75rem' }}
                onClick={() => contributeGoal(g.id, 10000)}
              >
                + Contribute {formatAmt(10000, { compact: true })}
              </button>
            </div>
          );
        })}
      </div>

      {/* Debt Payoff Simulator */}
      <section className="surface-card stack-md">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--ink)' }}>
              Debt Payoff Simulator
            </h2>
            <p className="tabular-num" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
              Avalanche vs. Snowball · Total debt {formatAmt(maxDebtCents, { compact: true })}
            </p>
          </div>

          <div className="seg-tabs">
            <button
              id="strategy-avalanche"
              type="button"
              className={`seg-tab ${strategy === 'avalanche' ? 'active' : ''}`}
              onClick={() => setStrategy('avalanche')}
            >
              Avalanche (Lowest Interest)
            </button>
            <button
              id="strategy-snowball"
              type="button"
              className={`seg-tab ${strategy === 'snowball' ? 'active' : ''}`}
              onClick={() => setStrategy('snowball')}
            >
              Snowball (Quickest Wins)
            </button>
          </div>
        </div>

        <div
          className="sub-card"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div style={{ flex: '1 1 260px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.4rem' }}>
              <span style={{ fontWeight: 500, color: 'var(--ink)' }}>Extra Monthly Debt Payment</span>
              <span className="tabular-num" style={{ fontWeight: 600, color: 'var(--accent-mid)' }}>
                {formatAmt(extraMonthlyCents, { compact: true })}/mo
              </span>
            </div>
            <input
              id="debt-extra-slider"
              aria-label="Extra monthly debt payment"
              type="range"
              min="0"
              max="800"
              step="25"
              className="range-slider"
              value={extraMonthlyCents / 100}
              onChange={(e) => setExtraMonthlyCents(Number(e.target.value) * 100)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, auto)', gap: '0.65rem' }}>
            <div style={{ padding: '0.5rem 0.75rem', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.6875rem', color: 'var(--ink-muted)' }}>Debt-Free</div>
              <div className="tabular-num" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ink)' }}>
                {activeSim.months} mos
              </div>
            </div>
            <div style={{ padding: '0.5rem 0.75rem', borderRadius: 10, background: 'var(--accent-soft)', border: '1px solid var(--accent-border)' }}>
              <div style={{ fontSize: '0.6875rem', color: 'var(--accent)' }}>Saved</div>
              <div className="tabular-num" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--accent-mid)' }}>
                {formatAmt(interestSaved, { compact: true })}
              </div>
            </div>
            <div style={{ padding: '0.5rem 0.75rem', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.6875rem', color: 'var(--ink-muted)' }}>Faster</div>
              <div className="tabular-num" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ink)' }}>
                {monthsSaved} mos
              </div>
            </div>
          </div>
        </div>

        <div className="split-12" style={{ alignItems: 'center' }}>
          <div className="col-span-7">
            <DebtPayoffChart
              avalanche={avalanche}
              snowball={snowball}
              minOnly={minOnly}
              activeStrategy={strategy}
              maxDebtCents={maxDebtCents}
            />
          </div>

          <div className="col-span-5 stack-sm">
            <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)', fontWeight: 600 }}>
              Payoff Priority Order ({strategy})
            </div>
            {activeSim.priorityOrder.map((d, idx) => (
              <div
                key={d.id}
                className="sub-card"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}
              >
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink)' }}>
                    {idx + 1}. {d.name}
                  </div>
                  <div className="tabular-num" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    {d.debtType} · Min {formatAmt(d.minPaymentCents, { compact: true })}/mo
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="tabular-num" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ink)' }}>
                    {formatAmt(d.balanceCents, { compact: true })}
                  </div>
                  <div
                    className="tabular-num"
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      color: d.aprBps >= 1500 ? 'var(--coral)' : 'var(--ink-muted)',
                    }}
                  >
                    {(d.aprBps / 100).toFixed(2)}% APR
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
