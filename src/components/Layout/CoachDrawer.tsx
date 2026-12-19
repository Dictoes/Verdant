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
                Verdant AI Coach
              </span>
              <span className="status-pill positive">Grounded Math</span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
              Gemini 2.5 Flash · Live ledger &amp; bill context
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
              onClick={() => void sendCoachMessage('Check my upcoming bill deadlines and bank balances.')}
            >
              Bill coverage briefing
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => void sendCoachMessage('Can I afford a $650 flight before payday?')}
            >
              Afford $650 flight?
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => void sendCoachMessage('How much do people owe me right now?')}
            >
              Money owed to me
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              id="drawer-coach-input"
              type="text"
              className="input-dark"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about affordability, bills, or debt..."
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

          <div style={{ fontSize: '0.6875rem', color: 'var(--ink-faint)', lineHeight: 1.4 }}>
            Educational budgeting &amp; planning coach grounded in deterministic calculations — not
            licensed financial, tax, or legal advice.
          </div>
        </div>
      </aside>
    </>
  );
}
