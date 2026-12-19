import { Search } from 'lucide-react';
import { Fragment, useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';

function renderSafeBoldText(htmlString: string) {
  const parts = htmlString.split(/(<strong>.*?<\/strong>)/g);
  return parts.map((part, idx) => {
    const match = /^<strong>(.*?)<\/strong>$/.exec(part);
    if (match) {
      return (
        <strong key={idx} style={{ color: 'var(--ink)', fontWeight: 600 }}>
          {match[1]}
        </strong>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function QuickLogBar() {
  const {
    mode,
    quickLogImpactHtml,
    dismissQuickLogImpact,
    runQuickLogCommand,
    setAddTxOpen,
  } = useFinance();
  const [inputValue, setInputValue] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    runQuickLogCommand(inputValue.trim());
    setInputValue('');
  };

  return (
    <div className="quick-log-strip">
      <div className="quick-log-inner">
        <form onSubmit={handleSubmit} className="quick-log-form">
          <div className="quick-log-input-wrap">
            <Search size={15} style={{ color: 'var(--ink-faint)', flexShrink: 0 }} />
            <input
              id="quick-log-input"
              type="text"
              className="quick-log-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder='Quick log — "Starbucks 6.50", "Paid Fiber Internet 79", "Transfer 150 to GCash", or "Lent Alex 45"'
            />
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexShrink: 0 }}>
            <button id="quick-log-submit" type="submit" className="btn-pill-cta">
              Quick Log
            </button>
            <button
              id="quick-add-modal-btn"
              type="button"
              className="btn-pill-dark"
              onClick={() => setAddTxOpen(true)}
            >
              + Entry
            </button>
          </div>
        </form>

        <div className="quick-actions-row">
          <div className="quick-chips">
            <span style={{ color: 'var(--ink-faint)', marginRight: '0.15rem' }}>Try:</span>
            <button
              id="chip-groceries"
              type="button"
              className="chip-btn"
              onClick={() => runQuickLogCommand('Groceries 68')}
            >
              Groceries · $68
            </button>
            <button
              id="chip-settle-fiber"
              type="button"
              className="chip-btn danger"
              onClick={() => runQuickLogCommand('Paid Fiber Internet 79')}
            >
              Settle Overdue Fiber · $79
            </button>
            <button
              id="chip-transfer-gcash"
              type="button"
              className="chip-btn mint"
              onClick={() => runQuickLogCommand('Transfer 150 to GCash')}
            >
              Transfer $150 to GCash
            </button>
            <button
              id="chip-lent-alex"
              type="button"
              className="chip-btn"
              onClick={() => runQuickLogCommand('Lent Alex 45')}
            >
              Record IOU · Alex $45
            </button>
          </div>

          <span
            className="hide-mobile"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.72rem',
              color: 'var(--ink-muted)',
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '9999px',
                backgroundColor: 'var(--accent-mid)',
              }}
            />
            {mode === 'supabase' ? 'Supabase RLS Live' : 'Private Mirror Mode · No Bank Passwords'}
          </span>
        </div>

        {quickLogImpactHtml && (
          <div id="quick-log-impact-banner" className="impact-banner fade-in">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', minWidth: 0 }}>
              <span className="impact-badge">Coach Impact</span>
              <span style={{ color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                {renderSafeBoldText(quickLogImpactHtml)}
              </span>
            </div>
            <button
              type="button"
              onClick={dismissQuickLogImpact}
              style={{
                background: 'transparent',
                border: 0,
                color: 'var(--ink-muted)',
                fontSize: '0.74rem',
                fontWeight: 500,
                flexShrink: 0,
              }}
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
