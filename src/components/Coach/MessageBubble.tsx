import { Fragment, type ReactNode } from 'react';
import { useFinance } from '../../context/FinanceContext';
import type { CoachMessage } from '../../engine/types';

const INLINE_TOKEN = /(\*\*[^*]+?\*\*|__[^_]+?__|\*[^*\s][^*]*?\*|_[^_\s][^_]*?_|`[^`]+?`)/g;

function renderInline(text: string): ReactNode[] {
  return text.split(INLINE_TOKEN).map((seg, i) => {
    if (!seg) return null;
    const bold = /^(?:\*\*|__)(.+)(?:\*\*|__)$/.exec(seg);
    if (bold) {
      return (
        <strong key={i} className="md-strong">
          {bold[1]}
        </strong>
      );
    }
    const code = /^`(.+)`$/.exec(seg);
    if (code) {
      return (
        <code key={i} className="md-code">
          {code[1]}
        </code>
      );
    }
    const italic = /^(?:\*|_)(.+)(?:\*|_)$/.exec(seg);
    if (italic) {
      return (
        <em key={i} className="md-em">
          {italic[1]}
        </em>
      );
    }
    // Strip any stray markdown markers the model left unbalanced
    return <Fragment key={i}>{seg.replace(/\*+/g, '')}</Fragment>;
  });
}

type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'para'; text: string }
  | { kind: 'list'; ordered: boolean; items: { text: string; depth: number }[] };

function parseBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) {
      blocks.push({ kind: 'para', text: para.join(' ') });
      para = [];
    }
  };

  for (const raw of content.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) {
      flushPara();
      continue;
    }

    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      flushPara();
      blocks.push({ kind: 'heading', text: heading[1] });
      continue;
    }

    const bullet = /^(\s*)[-*\u2022]\s+(.*)$/.exec(line);
    const numbered = /^(\s*)\d+[.)]\s+(.*)$/.exec(line);
    const item = bullet ?? numbered;
    if (item) {
      flushPara();
      const ordered = Boolean(numbered && !bullet);
      const depth = Math.min(2, Math.floor(item[1].replace(/\t/g, '  ').length / 2));
      const last = blocks[blocks.length - 1];
      if (last && last.kind === 'list' && (depth > 0 || last.ordered === ordered)) {
        last.items.push({ text: item[2], depth });
      } else {
        blocks.push({ kind: 'list', ordered, items: [{ text: item[2], depth }] });
      }
      continue;
    }

    para.push(line.trim());
  }
  flushPara();
  return blocks;
}

function MarkdownBody({ content }: { content: string }) {
  const blocks = parseBlocks(content);
  return (
    <div className="md-body">
      {blocks.map((block, idx) => {
        if (block.kind === 'heading') {
          return (
            <p key={idx} className="md-heading">
              {renderInline(block.text)}
            </p>
          );
        }
        if (block.kind === 'para') {
          return (
            <p key={idx} className="md-para">
              {renderInline(block.text)}
            </p>
          );
        }
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag key={idx} className="md-list">
            {block.items.map((it, j) => (
              <li key={j} className={it.depth > 0 ? `md-li md-li-depth-${it.depth}` : 'md-li'}>
                {renderInline(it.text)}
              </li>
            ))}
          </ListTag>
        );
      })}
    </div>
  );
}

export function MessageBubble({ message }: { message: CoachMessage }) {
  const { formatAmt } = useFinance();

  if (message.role === 'user') {
    return <div className="msg-user">{message.content}</div>;
  }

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

      <MarkdownBody content={message.content} />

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
