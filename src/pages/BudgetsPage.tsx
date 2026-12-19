import { useFinance } from '../context/FinanceContext';

export function BudgetsPage() {
  const {
    state,
    snapshot,
    updateBudgetLimit,
    copyPreviousMonthBudgets,
    generatePlan,
    applyBudgetPlan,
    setActiveTab,
    formatAmt,
  } = useFinance();

  const needsBudget = snapshot.budgetStatus
    .filter((b) => b.bucket === 'needs')
    .reduce((s, b) => s + b.limitCents, 0);
  const wantsBudget = snapshot.budgetStatus
    .filter((b) => b.bucket === 'wants')
    .reduce((s, b) => s + b.limitCents, 0);
  const baseIncome = Math.max(1, snapshot.incomeCents || state.profile.monthlyIncomeCents);
  const savingsAlloc = Math.max(0, baseIncome - needsBudget - wantsBudget);

  const nPct = Math.round((needsBudget / baseIncome) * 100);
  const wPct = Math.round((wantsBudget / baseIncome) * 100);
  const sPct = Math.max(0, 100 - nPct - wPct);

  const budgetPlan = state.actionPlans.find((p) => p.planType === 'budget_builder');

  const handleApplyAiBudget = () => {
    if (budgetPlan) {
      applyBudgetPlan(budgetPlan.id);
    } else {
      generatePlan('budget_builder');
      setActiveTab('coach');
    }
  };

  return (
    <div className="stack-lg fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Monthly Budgets ({state.activeMonth})</h1>
          <p className="page-subtitle tabular-num">
            50 / 30 / 20 allocation on {formatAmt(baseIncome, { compact: true })} monthly income
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            id="copy-last-month-btn"
            type="button"
            className="btn-pill-dark"
            onClick={copyPreviousMonthBudgets}
          >
            Copy Last Month
          </button>
          <button
            id="apply-ai-budget-btn"
            type="button"
            className="btn-pill-cta"
            onClick={handleApplyAiBudget}
          >
            {budgetPlan?.status === 'applied' ? 'AI Budget Applied' : 'Apply AI Budget Caps'}
          </button>
        </div>
      </div>

      {/* 50 / 30 / 20 Allocation Bar */}
      <div className="surface-card stack-md">
        <div
          style={{
            width: '100%',
            height: 12,
            borderRadius: '9999px',
            overflow: 'hidden',
            display: 'flex',
            backgroundColor: 'var(--border)',
          }}
        >
          <div style={{ width: `${Math.min(100, nPct)}%`, backgroundColor: 'var(--accent)' }} />
          <div style={{ width: `${Math.min(100, wPct)}%`, backgroundColor: 'var(--sage)' }} />
          <div style={{ width: `${Math.min(100, sPct)}%`, backgroundColor: 'var(--teal)' }} />
        </div>

        <div className="cards-3col">
          <div className="sub-card">
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Essentials ({nPct}% · Target 50%)
            </div>
            <div className="tabular-num" style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--ink)', marginTop: '0.2rem' }}>
              {formatAmt(needsBudget)}
            </div>
          </div>

          <div className="sub-card">
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Discretionary ({wPct}% · Target 30%)
            </div>
            <div className="tabular-num" style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--ink)', marginTop: '0.2rem' }}>
              {formatAmt(wantsBudget)}
            </div>
          </div>

          <div
            className="sub-card"
            style={{
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>
              Savings &amp; Debt ({sPct}% · Target 20%)
            </div>
            <div className="tabular-num" style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--accent-mid)', marginTop: '0.2rem' }}>
              {formatAmt(savingsAlloc)}
            </div>
          </div>
        </div>
      </div>

      {/* Category Limits & Burn-Rate Pace */}
      <div className="surface-card stack-sm">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginBottom: '0.25rem',
          }}
        >
          <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink)' }}>
            Category Caps &amp; Burn-Rate Pace
          </h2>
          <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
            Vertical marker indicates Day {state.dayOfMonth} pace
          </span>
        </div>

        {snapshot.budgetStatus.map((b) => {
          const pct = Math.min(100, Math.round(b.pct * 100));
          const fill =
            b.status === 'over'
              ? 'var(--coral)'
              : b.status === 'pacing_high'
                ? 'var(--amber)'
                : 'var(--chart-income)';

          return (
            <div key={b.budgetId} className="sub-card">
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  marginBottom: '0.55rem',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink)' }}>
                    {b.categoryName}
                  </span>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: 'var(--ink-faint)',
                    }}
                  >
                    {b.bucket}
                  </span>
                  {b.status === 'pacing_high' && (
                    <span className="status-pill warning tabular-num">
                      Projected: {formatAmt(b.projectedCents, { compact: true })}
                    </span>
                  )}
                  {b.status === 'over' && (
                    <span className="status-pill critical tabular-num">
                      Over by {formatAmt(b.spentCents - b.limitCents)}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
                  <span className="tabular-num" style={{ color: 'var(--ink-muted)' }}>
                    Spent <strong style={{ color: 'var(--ink)' }}>{formatAmt(b.spentCents)}</strong> /
                  </span>
                  <input
                    aria-label={`${b.categoryName} limit in USD base`}
                    type="number"
                    step="10"
                    min="20"
                    className="input-dark tabular-num"
                    style={{ width: 92, padding: '0.3rem 0.5rem', textAlign: 'right', fontSize: '0.78rem' }}
                    value={Math.round(b.limitCents / 100)}
                    onChange={(e) => {
                      const val = Math.max(20, Number(e.target.value) || 20);
                      updateBudgetLimit(b.budgetId, Math.round(val * 100));
                    }}
                  />
                </div>
              </div>

              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${pct}%`, backgroundColor: fill }} />
                <div
                  className="pace-marker"
                  style={{ left: `${Math.round(snapshot.paceRatio * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
