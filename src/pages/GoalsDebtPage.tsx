import { Plus, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import { CURRENCY_CATALOG, parseCurrencyToUsdBaseCents } from '../engine/currency';
import { simulateDebtPayoff } from '../engine/financeEngine';
import type { DebtStrategy } from '../engine/types';
import { DebtPayoffChart } from '../components/Charts/DebtPayoffChart';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getShortMonth(activeMonth: string): string {
  const [, m] = activeMonth.split('-');
  const idx = Math.max(0, Math.min(11, (Number.parseInt(m, 10) || 1) - 1));
  return SHORT_MONTHS[idx];
}

export function GoalsDebtPage() {
  const {
    state,
    snapshot,
    recurringCharges,
    contributeGoal,
    payInstallment,
    collectReceivable,
    addDebt,
    removeDebt,
    formatAmt,
  } = useFinance();

  const currencyMeta = CURRENCY_CATALOG[state.profile.currency] ?? CURRENCY_CATALOG.USD;
  const shortMonth = getShortMonth(state.activeMonth);
  const [strategy, setStrategy] = useState<DebtStrategy>('avalanche');
  const [extraMonthlyCents, setExtraMonthlyCents] = useState(0);
  const [canceledSubKeys, setCanceledSubKeys] = useState<string[]>([]);
  const [showAddDebt, setShowAddDebt] = useState(false);
  const [debtName, setDebtName] = useState('');
  const [debtType, setDebtType] = useState('Credit Card');
  const [debtBalance, setDebtBalance] = useState('');
  const [debtApr, setDebtApr] = useState('24');
  const [debtMinPayment, setDebtMinPayment] = useState('');

  const handleAddDebt = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = debtName.trim();
    const balanceCents = parseCurrencyToUsdBaseCents(debtBalance, state.profile.currency);
    const minPaymentCents = parseCurrencyToUsdBaseCents(debtMinPayment, state.profile.currency);
    const aprVal = Math.max(0, Number(debtApr) || 0);
    if (!trimmed || balanceCents <= 0 || minPaymentCents <= 0) return;

    addDebt({
      name: trimmed,
      debtType,
      balanceCents,
      aprBps: Math.round(aprVal * 100),
      minPaymentCents,
      dueDay: 15,
    });
    setDebtName('');
    setDebtType('Credit Card');
    setDebtBalance('');
    setDebtApr('24');
    setDebtMinPayment('');
    setShowAddDebt(false);
  };

  const simulatedCanceledMonthlyCents = useMemo(
    () =>
      recurringCharges
        .filter((r) => canceledSubKeys.includes(r.merchantKey))
        .reduce((sum, r) => sum + r.latestAmountCents, 0),
    [recurringCharges, canceledSubKeys],
  );
  const totalRecurringAnnualCents = useMemo(
    () => recurringCharges.reduce((sum, r) => sum + r.annualizedCents, 0),
    [recurringCharges],
  );
  const effectiveExtraCents = extraMonthlyCents + simulatedCanceledMonthlyCents;

  const avalanche = useMemo(
    () => simulateDebtPayoff(state.debts, effectiveExtraCents, 'avalanche'),
    [state.debts, effectiveExtraCents],
  );
  const snowball = useMemo(
    () => simulateDebtPayoff(state.debts, effectiveExtraCents, 'snowball'),
    [state.debts, effectiveExtraCents],
  );
  const minOnly = useMemo(
    () => simulateDebtPayoff(state.debts, 0, 'avalanche'),
    [state.debts],
  );

  const toggleCanceledSub = (merchantKey: string) => {
    setCanceledSubKeys((prev) =>
      prev.includes(merchantKey)
        ? prev.filter((k) => k !== merchantKey)
        : [...prev, merchantKey],
    );
  };

  const activeSim = strategy === 'avalanche' ? avalanche : snowball;
  const maxDebtCents = state.debts.reduce((s, d) => s + d.balanceCents, 0);
  const interestSaved = Math.max(0, minOnly.totalInterestCents - activeSim.totalInterestCents);
  const monthsSaved = Math.max(0, minOnly.months - activeSim.months);

  return (
    <div className="stack-lg fade-in">
      <div id="goals-page-header" className="page-header">
        <div>
          <h1 className="page-title">Goals &amp; Debt</h1>
          <p className="page-subtitle">
            Savings targets, installments, lending, and debt payoff
          </p>
        </div>
      </div>

      {/* Installments + Money Owed to You */}
      <div className="split-12">
        <div className="surface-card col-span-6 stack-sm">
          <div>
            <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink)' }}>
              Installments
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Included in your cashflow forecast
            </p>
          </div>

          {state.installments.length === 0 && (
            <div className="empty-state-card" style={{ minHeight: 110 }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                No active installment plans tracked yet.
              </span>
            </div>
          )}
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
                      Due {shortMonth} {inst.dueDay} · {inst.paidMonths}/{inst.totalMonths} paid (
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
              Money Owed to You
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Pending collections:{' '}
              <strong className="tabular-num" style={{ color: 'var(--accent-mid)' }}>
                {formatAmt(snapshot.owedToMeCents)}
              </strong>
            </p>
          </div>

          {state.receivables.length === 0 && (
            <div className="empty-state-card" style={{ minHeight: 110 }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                No pending IOUs yet. Use Quick Log (e.g. &ldquo;Lent Friend 20&rdquo;) to track money owed to you.
              </span>
            </div>
          )}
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
                  {r.collected ? 'Collected & deposited to primary account' : r.dueLabel}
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
      {state.goals.length === 0 ? (
        <div className="empty-state-card" style={{ minHeight: 110 }}>
          <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink)' }}>
            No savings goals created yet
          </div>
          <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            Goals and emergency reserve targets will appear here once added to your plan.
          </span>
        </div>
      ) : (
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
      )}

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
              {strategy === 'avalanche'
                ? 'Pays your highest interest rate first to save the most money'
                : 'Pays your smallest balance first to clear debts faster'}{' '}
              · Total debt {formatAmt(maxDebtCents, { compact: true })}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <div className="seg-tabs" role="tablist" aria-label="Debt payoff strategy">
              <button
                id="strategy-avalanche"
                type="button"
                role="tab"
                aria-selected={strategy === 'avalanche'}
                className={`seg-tab ${strategy === 'avalanche' ? 'active' : ''}`}
                onClick={() => setStrategy('avalanche')}
              >
                Highest Interest
              </button>
              <button
                id="strategy-snowball"
                type="button"
                role="tab"
                aria-selected={strategy === 'snowball'}
                className={`seg-tab ${strategy === 'snowball' ? 'active' : ''}`}
                onClick={() => setStrategy('snowball')}
              >
                Smallest Debt
              </button>
            </div>
            <button
              id="add-debt-open-btn"
              type="button"
              className="btn-pill-cta"
              onClick={() => setShowAddDebt((prev) => !prev)}
            >
              <Plus size={14} />
              <span>{showAddDebt ? 'Close Form' : 'Add Debt'}</span>
            </button>
          </div>
        </div>

        {showAddDebt && (
          <form onSubmit={handleAddDebt} className="sub-card stack-sm fade-in">
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink)' }}>
              Add a Debt or Loan
            </div>
            <div className="form-row-2">
              <div>
                <label className="field-label" htmlFor="debt-name-input">
                  Debt Name
                </label>
                <input
                  id="debt-name-input"
                  className="input-dark"
                  required
                  value={debtName}
                  onChange={(e) => setDebtName(e.target.value)}
                  placeholder="e.g. BDO Credit Card, Car Loan"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="debt-type-select">
                  Type
                </label>
                <select
                  id="debt-type-select"
                  className="input-dark"
                  value={debtType}
                  onChange={(e) => setDebtType(e.target.value)}
                >
                  <option value="Credit Card">Credit Card</option>
                  <option value="Personal Loan">Personal Loan</option>
                  <option value="Car Loan">Car Loan</option>
                  <option value="Student Loan">Student Loan</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div>
                <label className="field-label" htmlFor="debt-balance-input">
                  Balance ({currencyMeta.code} {currencyMeta.symbol})
                </label>
                <input
                  id="debt-balance-input"
                  type="number"
                  min={currencyMeta.decimals === 0 ? '1' : '0.01'}
                  step={currencyMeta.decimals === 0 ? '1' : '0.01'}
                  required
                  className="input-dark tabular-num"
                  value={debtBalance}
                  onChange={(e) => setDebtBalance(e.target.value)}
                  placeholder={currencyMeta.code === 'PHP' ? '15000' : '1500'}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="debt-apr-input">
                  Yearly Interest Rate (%)
                </label>
                <input
                  id="debt-apr-input"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  className="input-dark tabular-num"
                  value={debtApr}
                  onChange={(e) => setDebtApr(e.target.value)}
                  placeholder="24"
                />
              </div>
            </div>

            <div className="form-row-2" style={{ alignItems: 'end' }}>
              <div>
                <label className="field-label" htmlFor="debt-min-input">
                  Minimum Monthly Payment ({currencyMeta.code} {currencyMeta.symbol})
                </label>
                <input
                  id="debt-min-input"
                  type="number"
                  min={currencyMeta.decimals === 0 ? '1' : '0.01'}
                  step={currencyMeta.decimals === 0 ? '1' : '0.01'}
                  required
                  className="input-dark tabular-num"
                  value={debtMinPayment}
                  onChange={(e) => setDebtMinPayment(e.target.value)}
                  placeholder={currencyMeta.code === 'PHP' ? '1000' : '50'}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn-pill-dark"
                  onClick={() => setShowAddDebt(false)}
                >
                  Cancel
                </button>
                <button id="debt-save-btn" type="submit" className="btn-pill-cta">
                  Save Debt
                </button>
              </div>
            </div>
          </form>
        )}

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
                {formatAmt(effectiveExtraCents, { compact: true })}/mo
                {simulatedCanceledMonthlyCents > 0
                  ? ` (incl. ${formatAmt(simulatedCanceledMonthlyCents, { compact: true })} canceled)`
                  : ''}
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

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.55rem', width: '100%' }}>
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
              Payoff Order · {strategy === 'avalanche' ? 'Highest Interest First' : 'Smallest Debt First'}
            </div>
            {activeSim.priorityOrder.length === 0 ? (
              <div className="sub-card" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                Add a credit card or loan above to compare Highest Interest vs Smallest Debt payoff timelines.
              </div>
            ) : (
              activeSim.priorityOrder.map((d, idx) => (
                <div
                  key={d.id}
                  className="sub-card"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink)' }}>
                      {idx + 1}. {d.name}
                    </div>
                    <div className="tabular-num" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                      {d.debtType} · Min {formatAmt(d.minPaymentCents, { compact: true })}/mo
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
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
                    <button
                      type="button"
                      className="icon-circle-btn"
                      style={{ width: 30, height: 30, color: 'var(--ink-faint)' }}
                      onClick={() => removeDebt(d.id)}
                      aria-label={`Remove ${d.name}`}
                      title="Remove debt"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Subscription Radar: Cancel to Accelerate */}
      <section className="surface-card stack-sm" aria-label="Subscription Radar">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <div>
            <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink)' }}>
              Subscription Radar
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Toggle subscriptions to preview how canceling speeds up debt payoff.
            </p>
          </div>
          {recurringCharges.length > 0 && (
            <span className="status-pill neutral tabular-num">
              {formatAmt(totalRecurringAnnualCents, { compact: true })}/yr total
            </span>
          )}
        </div>

        {simulatedCanceledMonthlyCents > 0 && (
          <div className="sub-radar-summary tabular-num">
            Simulated savings:{' '}
            <strong>{formatAmt(simulatedCanceledMonthlyCents, { compact: true })}/mo</strong> (
            <strong>{formatAmt(simulatedCanceledMonthlyCents * 12, { compact: true })}/yr</strong>)
            {monthsSaved > 0 ? ` · Payoff ${monthsSaved} mo faster` : ''}
          </div>
        )}

        {recurringCharges.length === 0 ? (
          <div className="empty-state-card" style={{ minHeight: 100 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              No recurring subscriptions detected yet.
            </span>
          </div>
        ) : (
          <div className="stack-sm">
            {recurringCharges.map((sub) => {
              const isCanceled = canceledSubKeys.includes(sub.merchantKey);
              return (
                <div
                  key={sub.merchantKey}
                  className={`sub-card sub-radar-row ${isCanceled ? 'canceled' : ''}`}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
                      <span
                        style={{
                          fontSize: '0.85rem',
                          fontWeight: 600,
                          color: isCanceled ? 'var(--ink-muted)' : 'var(--ink)',
                          textDecoration: isCanceled ? 'line-through' : 'none',
                        }}
                      >
                        {sub.merchantDisplay}
                      </span>
                      {sub.priceChangeCents > 0 && (
                        <span className="status-pill warning tabular-num">
                          +{formatAmt(sub.priceChangeCents, { compact: true })}/mo hike
                        </span>
                      )}
                    </div>
                    <div className="tabular-num" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                      {formatAmt(sub.latestAmountCents)}/mo · {formatAmt(sub.annualizedCents, { compact: true })}/yr
                    </div>
                  </div>
                  <button
                    type="button"
                    className={isCanceled ? 'btn-pill-cta' : 'btn-pill-dark'}
                    style={{ fontSize: '0.74rem', padding: '0.32rem 0.72rem', flexShrink: 0 }}
                    onClick={() => toggleCanceledSub(sub.merchantKey)}
                  >
                    {isCanceled ? 'Keep Again' : 'Simulate Cancel'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
