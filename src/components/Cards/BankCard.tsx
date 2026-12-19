import { useFinance } from '../../context/FinanceContext';
import type { VirtualAccount } from '../../engine/types';
import { BankLogo, NetworkLogo } from '../BankLogos/BankLogo';

interface BankCardProps {
  account: VirtualAccount;
  selected?: boolean;
  onSelect?: (accountId: string) => void;
}

export function BankCard({ account, selected = false, onSelect }: BankCardProps) {
  const { state, formatAmt } = useFinance();

  const isCredit = account.accountType === 'credit';
  const linkedBillsSum = state.bills
    .filter((b) => b.isActive && b.accountId === account.id && b.lastPaidMonth !== state.activeMonth)
    .reduce((sum, b) => sum + b.amountCents, 0);
  const isShort = !isCredit && linkedBillsSum > account.balanceCents;

  const statusLine = isShort
    ? `Gap: -${formatAmt(linkedBillsSum - account.balanceCents)}`
    : account.apy
      ? account.apy
      : account.dueDay
        ? `Due Dec ${account.dueDay}`
        : linkedBillsSum > 0
          ? `${formatAmt(linkedBillsSum, { compact: true })} bills covered`
          : `Exp ${account.expiry}`;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect?.(account.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(account.id);
        }
      }}
      className={`bank-card mesh-${account.bankKey} ${selected ? 'selected' : ''}`}
      style={{ opacity: selected ? 1 : 0.94 }}
    >
      {/* Subtle 8-point starburst accent */}
      <svg
        className="bank-card-starburst"
        width="46"
        height="46"
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M24 2L26.2 21.8L46 24L26.2 26.2L24 46L21.8 26.2L2 24L21.8 21.8L24 2Z"
          fill="#FFFFFF"
        />
        <path
          d="M10 10L23.5 22.5L38 10L25.5 23.5L38 38L24.5 25.5L10 38L22.5 24.5L10 10Z"
          stroke="#FFFFFF"
          strokeWidth="0.9"
        />
      </svg>

      {/* Top Row: Bank SVG Logo + Card Network */}
      <div className="bank-card-row">
        <BankLogo bankKey={account.bankKey} variant="card" />
        <NetworkLogo network={account.network} />
      </div>

      {/* Middle Row: EMV Chip + Balance */}
      <div className="bank-card-mid">
        <div>
          <div className="emv-chip">
            <svg
              width="24"
              height="16"
              viewBox="0 0 24 16"
              fill="none"
              stroke="rgba(255,255,255,0.82)"
              strokeWidth="1"
            >
              <line x1="8" y1="0" x2="8" y2="16" />
              <line x1="16" y1="0" x2="16" y2="16" />
              <line x1="0" y1="8" x2="24" y2="8" />
            </svg>
          </div>
          <div
            className="tabular-num"
            style={{
              fontSize: '0.75rem',
              color: 'rgba(255,255,255,0.88)',
              fontWeight: 500,
              letterSpacing: '0.12em',
            }}
          >
            •••• •••• •••• {account.last4}
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div
            style={{
              fontSize: '0.6875rem',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'rgba(255,255,255,0.78)',
            }}
          >
            {isCredit ? 'Balance Due' : 'Balance'}
          </div>
          <div className="tabular-num" style={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {formatAmt(account.balanceCents)}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="bank-card-footer">
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {account.accountName}
          </div>
          <div
            className="tabular-num"
            style={{ fontSize: '0.6875rem', color: 'rgba(255,255,255,0.82)' }}
          >
            {statusLine}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
          {isShort && (
            <span
              style={{
                fontSize: '0.625rem',
                padding: '0.15rem 0.5rem',
                borderRadius: '9999px',
                backgroundColor: '#EF4444',
                color: '#FFFFFF',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Low
            </span>
          )}
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M5 12.55a11 11 0 0 1 14.08 0" transform="rotate(90 12 12)" />
            <path d="M8.53 16.11a6 6 0 0 1 6.95 0" transform="rotate(90 12 12)" />
            <circle cx="12" cy="18" r="1" fill="rgba(255,255,255,0.9)" transform="rotate(90 12 12)" />
          </svg>
        </div>
      </div>
    </div>
  );
}
