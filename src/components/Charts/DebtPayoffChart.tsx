import { useFinance } from '../../context/FinanceContext';
import type { DebtPayoffResult, DebtStrategy } from '../../engine/types';

interface DebtPayoffChartProps {
  avalanche: DebtPayoffResult;
  snowball: DebtPayoffResult;
  minOnly: DebtPayoffResult;
  activeStrategy: DebtStrategy;
  maxDebtCents: number;
}

export function DebtPayoffChart({
  avalanche,
  snowball,
  minOnly,
  activeStrategy,
  maxDebtCents,
}: DebtPayoffChartProps) {
  const { formatAmt } = useFinance();
  const maxMonths = Math.max(minOnly.months, avalanche.months, snowball.months, 12);
  const safeMaxDebt = Math.max(100, maxDebtCents);

  const toPath = (points: { month: number; totalBalanceCents: number }[]) =>
    points
      .map((pt, idx) => {
        const x = 60 + (pt.month / maxMonths) * 478;
        const y = 165 - (pt.totalBalanceCents / safeMaxDebt) * 140;
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div>
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox="0 0 560 198"
          style={{ width: '100%', minWidth: 400, height: 'auto', display: 'block' }}
        >
          <line x1="60" y1="25" x2="538" y2="25" stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <text x="54" y="29" textAnchor="end" fill="var(--chart-label)" fontSize="11.5">
            {formatAmt(safeMaxDebt, { compact: true })}
          </text>
          <line x1="60" y1="95" x2="538" y2="95" stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <line x1="60" y1="165" x2="538" y2="165" stroke="var(--chart-axis)" />
          <text x="54" y="169" textAnchor="end" fill="var(--chart-label)" fontSize="11.5">
            0
          </text>

          <path
            d={toPath(minOnly.series)}
            fill="none"
            stroke="var(--chart-minonly)"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          <path
            d={toPath(snowball.series)}
            fill="none"
            stroke="var(--chart-snowball)"
            strokeWidth={activeStrategy === 'snowball' ? '2.8' : '1.6'}
            opacity={activeStrategy === 'snowball' ? 1 : 0.65}
          />
          <path
            d={toPath(avalanche.series)}
            fill="none"
            stroke="var(--chart-income)"
            strokeWidth={activeStrategy === 'avalanche' ? '2.8' : '1.6'}
            opacity={activeStrategy === 'avalanche' ? 1 : 0.65}
          />

          <text x="60" y="186" fill="var(--chart-label)" fontSize="11.5">
            Month 0
          </text>
          <text x="538" y="186" textAnchor="end" fill="var(--chart-label)" fontSize="11.5">
            Month {maxMonths}
          </text>
        </svg>
      </div>

      <div
        className="tabular-num"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '1rem',
          fontSize: '0.75rem',
          color: 'var(--ink-muted)',
          marginTop: '0.5rem',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ width: 12, height: 2.5, borderRadius: 2, backgroundColor: 'var(--chart-income)' }} />
          Avalanche ({avalanche.months} mos · {formatAmt(avalanche.totalInterestCents, { compact: true })} int.)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ width: 12, height: 2.5, borderRadius: 2, backgroundColor: 'var(--chart-snowball)' }} />
          Snowball ({snowball.months} mos · {formatAmt(snowball.totalInterestCents, { compact: true })} int.)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ width: 12, height: 2.5, borderRadius: 2, backgroundColor: 'var(--chart-minonly)' }} />
          Minimums Only ({minOnly.months} mos)
        </span>
      </div>
    </div>
  );
}
