import { Fragment } from 'react';
import { useFinance } from '../../context/FinanceContext';
import type { CoachMessage } from '../../engine/types';

function renderFormattedLine(line: string) {
  const segments = line.split(/(\*\*.*?\*\*)/g);
  return segments.map((seg, i) => {
    const match = /^\*\*(.*?)\*\*$/.exec(seg);
    if (match) {
      return (
        <strong key={i} style={{ color: 'var(--ink)', fontWeight: 600 }}>
          {match[1]}
        </strong>
      );
    }
    return <Fragment key={i}>{seg}</Fragment>;
  });
}

export function MessageBubble({ message }: { message: CoachMessage }) {
  const { formatAmt } = useFinance();

  if (message.role === 'user') {
    return <div className="msg-user">{message.content}</div>;
  }

  const lines = message.content.split('\n');

  return (
    <div className="msg-assistant">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          paddingBottom: '0.5rem',
          marginBottom: '0.55rem',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent-mid)' }}>
          Verdant Coach
        </span>
        <span style={{ fontSize: '0.6875rem', color: 'var(--ink-faint)' }}>
          {message.modelUsed ?? 'Deterministic Finance Engine'}
        </span>
      </div>

      <div>
        {lines.map((line, idx) => (
          <Fragment key={idx}>
            {renderFormattedLine(line)}
            {idx < lines.length - 1 && <br />}
          </Fragment>
        ))}
      </div>

      {message.citations && message.citations.length > 0 && (
        <details
          style={{
            marginTop: '0.75rem',
            paddingTop: '0.6rem',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <summary
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: 'var(--accent-mid)',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            Calculation Audit Trail ({message.citations.length} verified metrics)
          </summary>
          <div className="audit-grid">
            {message.citations.map((c, idx) => (
              <div key={idx} className="audit-cell">
                <span style={{ color: 'var(--ink-muted)' }}>{c.label}</span>
                <span className="tabular-num" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                  {c.cents !== undefined ? formatAmt(c.cents) : c.raw}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
