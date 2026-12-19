import { useState } from 'react';
import { useFinance } from '../../context/FinanceContext';

export function CashFlowChart() {
  const { snapshot, formatAmt } = useFinance();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const data = snapshot.monthlyHistory;
  const maxVal =
    Math.max(100000, ...data.map((d) => Math.max(d.incomeCents, d.expenseCents))) * 1.12;

  const active = hoveredIdx !== null ? data[hoveredIdx] : null;
  const current = data[data.length - 1];

  return (
    <div className="surface-card" style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}>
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
          <h2 style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink)' }}>
            4-Month Cash Flow
          </h2>
          <p className="tabular-num" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
            {active
              ? `${active.label}: Inflow ${formatAmt(active.incomeCents, { compact: true })} · Spending ${formatAmt(active.expenseCents, { compact: true })}`
              : current
                ? `Inflows vs. outflows · ${current.label}: ${formatAmt(current.incomeCents, { compact: true })} in, ${formatAmt(current.expenseCents, { compact: true })} out`
                : 'Inflows vs. outflows'}
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.9rem',
            fontSize: '0.74rem',
            color: 'var(--ink-muted)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 3,
                backgroundColor: 'var(--chart-income)',
              }}
            />
            Income
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 3,
                backgroundColor: 'var(--chart-expense)',
              }}
            />
            Spending
          </span>
        </div>
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox="0 0 560 220"
          style={{ width: '100%', minWidth: 380, height: 'auto', display: 'block' }}
        >
          <line x1="60" y1="22" x2="544" y2="22" stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <text x="52" y="26" textAnchor="end" fill="var(--chart-label)" fontSize="11.5">
            {formatAmt(Math.round(maxVal), { compact: true })}
          </text>

          <line x1="60" y1="100" x2="544" y2="100" stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <text x="52" y="104" textAnchor="end" fill="var(--chart-label)" fontSize="11.5">
            {formatAmt(Math.round(maxVal / 2), { compact: true })}
          </text>

          <line x1="60" y1="178" x2="544" y2="178" stroke="var(--chart-axis)" />
          <text x="52" y="182" textAnchor="end" fill="var(--chart-label)" fontSize="11.5">
            0
          </text>

          {data.map((d, idx) => {
            const xBase = 84 + idx * 116;
            const incH = Math.max(8, Math.round((d.incomeCents / maxVal) * 156));
            const expH = Math.max(8, Math.round((d.expenseCents / maxVal) * 156));
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={d.month}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={xBase - 8}
                  y="14"
                  width="80"
                  height="164"
                  rx="8"
                  fill={isHovered ? 'var(--surface-elevated)' : 'transparent'}
                />
                <rect
                  x={xBase}
                  y={178 - incH}
                  width="28"
                  height={incH}
                  rx="6"
                  fill={isHovered ? 'var(--chart-income-hover)' : 'var(--chart-income)'}
                />
                <rect
                  x={xBase + 34}
                  y={178 - expH}
                  width="28"
                  height={expH}
                  rx="6"
                  fill={isHovered ? 'var(--chart-expense-hover)' : 'var(--chart-expense)'}
                />
                <text
                  x={xBase + 31}
                  y="202"
                  textAnchor="middle"
                  fill={isHovered ? 'var(--ink)' : 'var(--chart-label)'}
                  fontSize="12"
                  fontWeight={isHovered ? '600' : '500'}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
