import { useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import { MessageBubble } from '../components/Coach/MessageBubble';

export function CoachPage() {
  const {
    state,
    sendCoachMessage,
    isCoachThinking,
    coachQuota,
    refreshInsights,
    updateInsightStatus,
    generatePlan,
    applyBudgetPlan,
    togglePlanStep,
    openCoachDrawer,
    formatAmt,
  } = useFinance();

  const [subTab, setSubTab] = useState<'chat' | 'insights' | 'plans'>('chat');
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isCoachThinking) return;
    void sendCoachMessage(draft);
    setDraft('');
  };

  const activeInsightsCount = state.insights.filter((i) => i.status === 'active').length;

  return (
    <div className="stack-md fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Financial Coach</h1>
          <p className="page-subtitle">
            Budgeting answers based on your accounts and bills.
          </p>
        </div>

        <div className="seg-tabs" role="tablist" aria-label="AI Coach views">
          <button
            id="coach-subtab-chat"
            type="button"
            role="tab"
            aria-selected={subTab === 'chat'}
            className={`seg-tab ${subTab === 'chat' ? 'active' : ''}`}
            onClick={() => setSubTab('chat')}
          >
            Chat
          </button>
          <button
            id="coach-subtab-insights"
            type="button"
            role="tab"
            aria-selected={subTab === 'insights'}
            className={`seg-tab ${subTab === 'insights' ? 'active' : ''}`}
            onClick={() => setSubTab('insights')}
          >
            Insights ({activeInsightsCount})
          </button>
          <button
            id="coach-subtab-plans"
            type="button"
            role="tab"
            aria-selected={subTab === 'plans'}
            className={`seg-tab ${subTab === 'plans' ? 'active' : ''}`}
            onClick={() => setSubTab('plans')}
          >
            Plans
          </button>
        </div>
      </div>

      {subTab === 'chat' && (
        <div className="surface-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="chat-scroll" style={{ maxHeight: 480 }}>
            {state.messages.map((m) => (
              <MessageBubble key={m.id} message={m} />
            ))}
            {isCoachThinking && (
              <div style={{ fontSize: '0.78rem', color: 'var(--accent-mid)' }}>
                Calculating verified metrics...
              </div>
            )}
          </div>

          <div
            style={{
              padding: '1rem',
              borderTop: '1px solid var(--border)',
              background: 'var(--surface)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              <button
                type="button"
                className="chip-btn"
                onClick={() => void sendCoachMessage('List my accounts')}
              >
                My balances
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => void sendCoachMessage('Add 1,500 pesos on my GCash')}
              >
                Add 1,500 to GCash
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => void sendCoachMessage('Check my upcoming bill deadlines and bank balances.')}
              >
                Upcoming bills
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => void sendCoachMessage('What can you do?')}
              >
                What can you do?
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                id="coach-page-input"
                type="text"
                className="input-dark"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about your account or give a command (e.g. Add 1,500 pesos on my GCash)..."
              />
              <button
                id="coach-page-send"
                type="submit"
                className="btn-pill-cta"
                disabled={isCoachThinking}
                style={{ flexShrink: 0 }}
              >
                Ask Coach
              </button>
            </form>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--ink-faint)' }}>
                For budgeting and planning only. Not financial, tax, or legal advice.
              </span>
              {coachQuota && (
                <span
                  id="coach-quota-badge"
                  className={`coach-quota-pill tabular-num ${
                    coachQuota.remaining === 0
                      ? 'empty'
                      : coachQuota.remaining <= 5
                        ? 'low'
                        : ''
                  }`}
                >
                  {coachQuota.remaining} / {coachQuota.limit} AI replies left today
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'insights' && (
        <div className="stack-md">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Automatically generated from your live accounts, bills, and spending pace
            </span>
            <button type="button" className="btn-pill-dark" onClick={refreshInsights}>
              Refresh Insights
            </button>
          </div>

          <div className="cards-3col">
            {state.insights.map((ins) => (
              <div
                key={ins.id}
                className="surface-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  opacity: ins.status === 'active' ? 1 : 0.52,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.6rem' }}>
                    <span
                      className={`status-pill ${
                        ins.severity === 'critical'
                          ? 'critical'
                          : ins.severity === 'warning'
                            ? 'warning'
                            : 'positive'
                      }`}
                    >
                      {ins.insightType === 'coverage'
                        ? 'Account Coverage'
                        : ins.insightType === 'overspend'
                          ? 'Pace Alert'
                          : ins.insightType === 'recurring'
                            ? 'Subscription Audit'
                            : 'Opportunity'}
                    </span>
                    <span className="tabular-num" style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink)' }}>
                      {formatAmt(ins.impactCents, { compact: true })}
                    </span>
                  </div>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ink)' }}>
                    {ins.title}
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '0.4rem', lineHeight: 1.5 }}>
                    {ins.summary}
                  </p>
                </div>

                <div
                  style={{
                    marginTop: '1rem',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                  }}
                >
                  <button
                    type="button"
                    className="btn-text-link"
                    onClick={() => openCoachDrawer(ins.suggestedPrompt)}
                  >
                    Discuss
                  </button>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button
                      type="button"
                      className="status-pill positive"
                      style={{ cursor: 'pointer' }}
                      onClick={() => updateInsightStatus(ins.id, 'applied')}
                    >
                      {ins.status === 'applied' ? 'Applied' : 'Apply'}
                    </button>
                    <button
                      type="button"
                      className="status-pill neutral"
                      style={{ cursor: 'pointer' }}
                      onClick={() => updateInsightStatus(ins.id, 'dismissed')}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'plans' && (
        <div className="stack-md">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn-pill-dark"
              onClick={() => generatePlan('budget_builder')}
            >
              Regenerate Budget Plan
            </button>
            <button
              type="button"
              className="btn-pill-dark"
              onClick={() => generatePlan('emergency_fund')}
            >
              Regenerate Emergency Plan
            </button>
            <button
              type="button"
              className="btn-pill-dark"
              onClick={() => generatePlan('debt_payoff')}
            >
              Regenerate Debt Plan
            </button>
          </div>

          <div className="cards-3col">
            {state.actionPlans.map((plan) => (
              <div key={plan.id} className="surface-card stack-sm">
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <div>
                    <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--accent-mid)', textTransform: 'uppercase' }}>
                      {plan.planType.replace('_', ' ')}
                    </span>
                    <h3 style={{ fontSize: '0.94rem', fontWeight: 600, color: 'var(--ink)', marginTop: '0.2rem' }}>
                      {plan.title}
                    </h3>
                  </div>
                  {plan.planType === 'budget_builder' && (
                    <button
                      id="apply-plan-budgets-btn"
                      type="button"
                      className="btn-pill-cta"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.72rem', flexShrink: 0 }}
                      onClick={() => applyBudgetPlan(plan.id)}
                    >
                      {plan.status === 'applied' ? 'Applied' : 'Apply Caps'}
                    </button>
                  )}
                </div>

                <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                  {plan.subtitle}
                </p>

                <div className="stack-sm">
                  {plan.steps.map((step) => (
                    <label
                      key={step.id}
                      className="sub-card"
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.55rem',
                        cursor: 'pointer',
                        fontSize: '0.76rem',
                        padding: '0.65rem',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={step.done}
                        onChange={() => togglePlanStep(plan.id, step.id)}
                        style={{ marginTop: 2, accentColor: 'var(--accent-mid)' }}
                      />
                      <span
                        style={{
                          color: step.done ? 'var(--ink-faint)' : 'var(--ink-secondary)',
                          textDecoration: step.done ? 'line-through' : 'none',
                        }}
                      >
                        {step.text}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
