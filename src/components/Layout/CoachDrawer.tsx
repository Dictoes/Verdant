import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { MessageBubble } from '../Coach/MessageBubble';

export function CoachDrawer() {
  const {
    state,
    coachDrawerOpen,
    closeCoachDrawer,
    sendCoachMessage,
    isCoachThinking,
    coachQuota,
  } = useFinance();

  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (coachDrawerOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [coachDrawerOpen, state.messages.length]);

  if (!coachDrawerOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isCoachThinking) return;
    void sendCoachMessage(draft);
    setDraft('');
  };

  return (
    <>
      <div className="backdrop" onClick={closeCoachDrawer} />
      <aside className="drawer fade-in" aria-label="Verdant AI Coach Drawer">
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
                AI Coach
              </span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
              Based on your accounts and bills
            </p>
          </div>
          <button
            id="close-coach-drawer"
            type="button"
            onClick={closeCoachDrawer}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close coach"
          >
            <X size={16} />
          </button>
        </div>

        <div ref={scrollRef} className="chat-scroll">
          {state.messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          {isCoachThinking && (
            <div style={{ fontSize: '0.75rem', color: 'var(--mint)' }}>
              Analyzing financial snapshot...
            </div>
          )}
        </div>

        <div
          style={{
            padding: '1rem',
            borderTop: '1px solid var(--border)',
            backgroundColor: 'var(--surface)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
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
              onClick={() => void sendCoachMessage('What can you do?')}
            >
              What can you do?
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              id="drawer-coach-input"
              type="text"
              className="input-dark"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about your account or say Add 1,500 pesos on my GCash..."
            />
            <button
              id="drawer-coach-send"
              type="submit"
              className="btn-pill-cta"
              disabled={isCoachThinking}
              style={{ flexShrink: 0 }}
            >
              Send
            </button>
          </form>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.6875rem', color: 'var(--ink-faint)', lineHeight: 1.4 }}>
              For budgeting and planning only. Not financial, tax, or legal advice.
            </span>
            {coachQuota && (
              <span
                className={`coach-quota-pill tabular-num ${
                  coachQuota.remaining === 0
                    ? 'empty'
                    : coachQuota.remaining <= 5
                      ? 'low'
                      : ''
                }`}
              >
                {coachQuota.remaining} / {coachQuota.limit} left today
              </span>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
