import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  CURRENCY_CATALOG,
  parseCurrencyToUsdBaseCents,
  usdBaseCentsToCurrencyAmount,
} from '../engine/currency';

export function BudgetsPage() {
  const {
    state,
    snapshot,
    updateProfile,
    addBudget,
    removeBudget,
    updateBudgetLimit,
    copyPreviousMonthBudgets,
    formatAmt,
  } = useFinance();
  const currencyMeta = CURRENCY_CATALOG[state.profile.currency] ?? CURRENCY_CATALOG.USD;

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingIncome, setEditingIncome] = useState(false);
  const [incomeInput, setIncomeInput] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [bucket, setBucket] = useState<'needs' | 'wants'>('needs');
  const [limitInput, setLimitInput] = useState('');

  const needsBudget = snapshot.budgetStatus
    .filter((b) => b.bucket === 'needs')
    .reduce((s, b) => s + b.limitCents, 0);
  const wantsBudget = snapshot.budgetStatus
    .filter((b) => b.bucket === 'wants')
    .reduce((s, b) => s + b.limitCents, 0);
  const configuredIncome = state.profile.monthlyIncomeCents;
  const hasMonthlyIncome = configuredIncome > 0;
  const savingsAlloc = hasMonthlyIncome
    ? Math.max(0, configuredIncome - needsBudget - wantsBudget)
    : 0;

  const nPct = hasMonthlyIncome ? Math.round((needsBudget / configuredIncome) * 100) : 0;
  const wPct = hasMonthlyIncome ? Math.round((wantsBudget / configuredIncome) * 100) : 0;
  const sPct = hasMonthlyIncome ? Math.max(0, 100 - nPct - wPct) : 0;

  const expenseCategorySuggestions = state.categories.filter((c) => c.type === 'expense');

  const handleOpenIncomeEdit = () => {
    const currentAmount = usdBaseCentsToCurrencyAmount(configuredIncome, state.profile.currency);
    setIncomeInput(currentAmount > 0 ? currentAmount.toFixed(currencyMeta.decimals) : '');
    setEditingIncome(true);
  };

  const handleSaveMonthlyIncome = (e: FormEvent) => {
    e.preventDefault();
    const monthlyIncomeCents = parseCurrencyToUsdBaseCents(incomeInput, state.profile.currency);
    if (monthlyIncomeCents <= 0) return;

    updateProfile({ monthlyIncomeCents });
    setEditingIncome(false);
    setIncomeInput('');
  };

  const handleAddBudget = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = categoryName.trim();
    const limitCents = parseCurrencyToUsdBaseCents(limitInput, state.profile.currency);
    if (!trimmed || limitCents <= 0) return;

    addBudget({
      categoryName: trimmed,
      bucket,
      limitCents,
    });
    setCategoryName('');
    setLimitInput('');
    setBucket('needs');
    setShowAddForm(false);
  };

  return (
    <div className="stack-lg fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Budgets</h1>
          <p className="page-subtitle tabular-num" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <span>
              {hasMonthlyIncome
                ? `${state.activeMonth} · Based on ${formatAmt(configuredIncome)} monthly income`
                : `${state.activeMonth} · Set your monthly income first`}
            </span>
            {hasMonthlyIncome && !editingIncome && (
              <button
                id="budget-edit-income-btn"
                type="button"
                className="btn-text-link"
                style={{ fontSize: '0.78rem' }}
                onClick={handleOpenIncomeEdit}
              >
                Edit Income
              </button>
            )}
          </p>
        </div>

        {hasMonthlyIncome && (
          <div className="page-header-actions">
            <button
              id="copy-last-month-btn"
              type="button"
              className="btn-pill-dark"
              onClick={copyPreviousMonthBudgets}
            >
              Copy Last Month
            </button>
            <button
              id="add-budget-open-btn"
              type="button"
              className="btn-pill-cta"
              onClick={() => setShowAddForm((prev) => !prev)}
            >
              <Plus size={14} />
              <span>{showAddForm ? 'Close Form' : 'Add Budget'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Required Monthly Income Setup / Inline Editor */}
      {(!hasMonthlyIncome || editingIncome) && (
        <form
          id="budget-income-setup-form"
          onSubmit={handleSaveMonthlyIncome}
          className="surface-card stack-sm fade-in"
        >
          <div>
            <h2 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--ink)' }}>
              {hasMonthlyIncome ? 'Update monthly income' : 'Set your monthly income'}
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '0.2rem', lineHeight: 1.5 }}>
              Your budget targets (50% Essentials, 30% Discretionary, 20% Savings &amp; Debt) will be calculated from this amount.
            </p>
          </div>

          <div className="form-row-2" style={{ alignItems: 'end' }}>
            <div>
              <label className="field-label" htmlFor="budget-monthly-income-input">
                Monthly Income ({currencyMeta.code} {currencyMeta.symbol})
              </label>
              <input
                id="budget-monthly-income-input"
                type="number"
                min={currencyMeta.decimals === 0 ? '1' : '0.01'}
                step={currencyMeta.decimals === 0 ? '1' : '0.01'}
                required
                className="input-dark tabular-num"
                value={incomeInput}
                onChange={(e) => setIncomeInput(e.target.value)}
                placeholder={currencyMeta.code === 'PHP' ? '35000' : '3500'}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              {hasMonthlyIncome && (
                <button
                  type="button"
                  className="btn-pill-dark"
                  onClick={() => setEditingIncome(false)}
                >
                  Cancel
                </button>
              )}
              <button id="budget-monthly-income-save" type="submit" className="btn-pill-cta">
                Save Monthly Income
              </button>
            </div>
          </div>
        </form>
      )}

      {hasMonthlyIncome && (
        <>
          {/* User-Driven Add Budget Form */}
          {showAddForm && (
        <form onSubmit={handleAddBudget} className="surface-card stack-sm fade-in">
          <div>
            <h2 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--ink)' }}>
              Add Budget Category
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
              Choose exactly what you want to budget for this month.
            </p>
          </div>

          <div className="form-row-2">
            <div>
              <label className="field-label" htmlFor="budget-name-input">
                What are you budgeting for?
              </label>
              <input
                id="budget-name-input"
                className="input-dark"
                list="budget-category-suggestions"
                required
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="e.g. Food, Rent, Load, Tuition"
              />
              <datalist id="budget-category-suggestions">
                {expenseCategorySuggestions.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="field-label" htmlFor="budget-bucket-select">
                Bucket
              </label>
              <select
                id="budget-bucket-select"
                className="input-dark"
                value={bucket}
                onChange={(e) => setBucket(e.target.value as 'needs' | 'wants')}
              >
                <option value="needs">Needs (Essential)</option>
                <option value="wants">Wants (Discretionary)</option>
              </select>
            </div>
          </div>

          <div className="form-row-2" style={{ alignItems: 'end' }}>
            <div>
              <label className="field-label" htmlFor="budget-limit-input">
                Monthly Limit ({currencyMeta.code} {currencyMeta.symbol})
              </label>
              <input
                id="budget-limit-input"
                type="number"
                min={currencyMeta.decimals === 0 ? '1' : '0.01'}
                step={currencyMeta.decimals === 0 ? '1' : '0.01'}
                required
                className="input-dark tabular-num"
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                placeholder={currencyMeta.code === 'PHP' ? '3000' : '300'}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn-pill-dark"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </button>
              <button id="budget-save-btn" type="submit" className="btn-pill-cta">
                Save Budget
              </button>
            </div>
          </div>
        </form>
      )}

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
            Your Budgets ({snapshot.budgetStatus.length})
          </h2>
          {snapshot.budgetStatus.length > 0 && (
            <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Marker shows Day {state.dayOfMonth} pace
            </span>
          )}
        </div>

        {snapshot.budgetStatus.length === 0 ? (
          <div className="empty-state-card" style={{ minHeight: 140 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink)' }}>
              No budgets set yet
            </div>
            <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', maxWidth: 320, lineHeight: 1.5 }}>
              Tap <strong>+ Add Budget</strong> above to add categories like food, rent, commute, load, or tuition.
            </p>
          </div>
        ) : (
          snapshot.budgetStatus.map((b) => {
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

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem' }}>
                    <span className="tabular-num" style={{ color: 'var(--ink-muted)' }}>
                      Spent <strong style={{ color: 'var(--ink)' }}>{formatAmt(b.spentCents)}</strong> /
                    </span>
                    <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>
                      {currencyMeta.symbol}
                    </span>
                    <input
                      aria-label={`${b.categoryName} limit in ${currencyMeta.code}`}
                      type="number"
                      step={currencyMeta.usdRate >= 10 ? '50' : '10'}
                      min="0"
                      className="input-dark tabular-num"
                      style={{ width: 92, height: 34, padding: '0.25rem 0.5rem', textAlign: 'right', fontSize: '0.78rem' }}
                      value={usdBaseCentsToCurrencyAmount(b.limitCents, state.profile.currency)}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        updateBudgetLimit(
                          b.budgetId,
                          parseCurrencyToUsdBaseCents(val, state.profile.currency),
                        );
                      }}
                    />
                    <button
                      type="button"
                      className="icon-circle-btn"
                      style={{ width: 32, height: 32, color: 'var(--ink-faint)' }}
                      onClick={() => removeBudget(b.budgetId)}
                      aria-label={`Remove ${b.categoryName} budget`}
                      title="Remove budget"
                    >
                      <Trash2 size={14} />
                    </button>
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
          })
        )}
      </div>
        </>
      )}
    </div>
  );
}
