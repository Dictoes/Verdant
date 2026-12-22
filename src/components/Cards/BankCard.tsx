import { Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type TouchEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { formatMoney } from '../../engine/currency';
import type { VirtualAccount } from '../../engine/types';
import { BankLogo, NetworkLogo } from '../BankLogos/BankLogo';

interface BankCardProps {
  account: VirtualAccount;
  selected?: boolean;
  onSelect?: (accountId: string) => void;
}

export function BankCard({ account, selected = false, onSelect }: BankCardProps) {
  const {
    state,
    setEditingAccountId,
    removeVirtualAccount,
    formatAmt,
    hideBalances,
    toggleHideBalances,
  } = useFinance();
  const hasNativeCurrency =
    Boolean(account.currency) && account.currency !== state.profile.currency;
  const primaryCardBalance = hasNativeCurrency
    ? hideBalances
      ? '••••••'
      : formatMoney(account.balanceCents, account.currency!)
    : formatAmt(account.balanceCents);
  const [confirmForId, setConfirmForId] = useState<string | null>(null);
  const [ledPulse, setLedPulse] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, rz: 0, gx: 50, gy: 50, active: false });
  const pulseTimerRef = useRef<number | null>(null);
  const tiltResetTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const pointerInteractingRef = useRef(false);
  const confirmRemove = confirmForId === account.id;

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      if (tiltResetTimerRef.current !== null) window.clearTimeout(tiltResetTimerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (!selected || confirmRemove || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (pointerInteractingRef.current) return;
      if (event.beta === null || event.gamma === null) return;
      const rx = clamp((event.beta - 45) * 0.22, -8, 8);
      const ry = clamp(event.gamma * 0.28, -10, 10);
      setTilt({
        rx,
        ry,
        rz: clamp(ry * 0.1, -1.2, 1.2),
        gx: clamp(50 + ry * 3, 10, 90),
        gy: clamp(50 - rx * 3, 10, 90),
        active: true,
      });
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [selected, confirmRemove]);

  const handleCardActivate = () => {
    onSelect?.(account.id);
    if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    setLedPulse(false);
    rafRef.current = window.requestAnimationFrame(() => {
      setLedPulse(true);
      pulseTimerRef.current = window.setTimeout(() => {
        setLedPulse(false);
      }, 1400);
    });
  };

  const applyTiltAt = (clientX: number, clientY: number, el: HTMLDivElement) => {
    if (confirmRemove) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    setTilt({
      rx: (0.5 - py) * 20,
      ry: (px - 0.5) * 24,
      rz: (px - 0.5) * 2.6,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const handleMouseTilt = (e: MouseEvent<HTMLDivElement>) => {
    pointerInteractingRef.current = true;
    if (tiltResetTimerRef.current !== null) window.clearTimeout(tiltResetTimerRef.current);
    applyTiltAt(e.clientX, e.clientY, e.currentTarget);
  };

  const handleTouchTilt = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    pointerInteractingRef.current = true;
    if (tiltResetTimerRef.current !== null) window.clearTimeout(tiltResetTimerRef.current);
    applyTiltAt(touch.clientX, touch.clientY, e.currentTarget);
  };

  const handleTiltReset = () => {
    pointerInteractingRef.current = false;
    if (tiltResetTimerRef.current !== null) window.clearTimeout(tiltResetTimerRef.current);
    setTilt({ rx: 0, ry: 0, rz: 0, gx: 50, gy: 50, active: false });
  };

  const handleTouchEnd = () => {
    pointerInteractingRef.current = false;
    if (tiltResetTimerRef.current !== null) window.clearTimeout(tiltResetTimerRef.current);
    tiltResetTimerRef.current = window.setTimeout(() => {
      setTilt({ rx: 0, ry: 0, rz: 0, gx: 50, gy: 50, active: false });
    }, 180);
  };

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
        ? `Due ${account.dueDay}`
        : linkedBillsSum > 0
          ? `${formatAmt(linkedBillsSum, { compact: true })} bills covered`
          : null;

  const frameStyle = {
    '--glare-x': `${tilt.gx.toFixed(1)}%`,
    '--glare-y': `${tilt.gy.toFixed(1)}%`,
    ...(tilt.active
      ? {
          transform: `perspective(680px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) rotateZ(${tilt.rz.toFixed(2)}deg) translateY(-4px) scale(1.015)`,
        }
      : {}),
  } as CSSProperties;

  return (
    <div
      className={`bank-card-frame ${selected ? 'selected' : ''} ${ledPulse ? 'led-pulse' : ''} ${tilt.active ? 'tilting' : ''}`}
      style={frameStyle}
      onMouseEnter={handleMouseTilt}
      onMouseMove={handleMouseTilt}
      onMouseLeave={handleTiltReset}
      onTouchStart={handleTouchTilt}
      onTouchMove={handleTouchTilt}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTiltReset}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={handleCardActivate}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCardActivate();
          }
        }}
        className={`bank-card mesh-${account.bankKey} ${selected ? 'selected' : ''}`}
        style={{ opacity: selected ? 1 : 0.94 }}
      >
        <span className="bank-card-sheen" aria-hidden="true" />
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
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.35rem',
              fontSize: '0.6875rem',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'rgba(255,255,255,0.78)',
            }}
          >
            <span>{isCredit ? 'Balance Due' : 'Balance'}</span>
            {hasNativeCurrency && (
              <span className="bank-card-native-badge">{account.currency}</span>
            )}
            <button
              type="button"
              className="bank-card-eye-btn"
              aria-label={hideBalances ? 'Show cash balance' : 'Hide cash balance'}
              aria-pressed={hideBalances}
              title={hideBalances ? 'Show cash balance' : 'Hide cash balance'}
              onClick={(e) => {
                e.stopPropagation();
                toggleHideBalances();
              }}
            >
              {hideBalances ? <EyeOff size={12} /> : <Eye size={12} />}
            </button>
          </div>
          <div className="tabular-num" style={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {primaryCardBalance}
          </div>
          {hasNativeCurrency && !hideBalances && (
            <div
              className="tabular-num"
              style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.74)', marginTop: '0.08rem' }}
            >
              ≈ {formatAmt(account.balanceCents, { compact: true })}
            </div>
          )}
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
          {statusLine && (
            <div
              className="tabular-num"
              style={{ fontSize: '0.6875rem', color: 'rgba(255,255,255,0.82)' }}
            >
              {statusLine}
            </div>
          )}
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
          <div className="bank-card-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="bank-card-icon-btn"
              onClick={(e) => {
                e.stopPropagation();
                setEditingAccountId(account.id);
              }}
              aria-label={`Edit ${account.accountName}`}
              title="Edit card"
            >
              <Pencil size={12} />
            </button>
            <button
              type="button"
              className="bank-card-icon-btn danger"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmForId(account.id);
              }}
              aria-label={`Remove ${account.accountName}`}
              title="Remove card"
            >
              <Trash2 size={12} />
            </button>
          </div>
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

      {/* Inline Remove Confirmation Overlay */}
      {confirmRemove && (
        <div
          className="bank-card-confirm-overlay fade-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#FFFFFF' }}>
            Are you sure you want to remove this account?
          </div>
          <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.78)' }}>
            {account.institutionName} •••• {account.last4}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.35rem' }}>
            <button
              type="button"
              className="bank-card-confirm-btn confirm"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmForId(null);
                removeVirtualAccount(account.id);
              }}
            >
              Yes
            </button>
            <button
              type="button"
              className="bank-card-confirm-btn cancel"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmForId(null);
              }}
            >
              No
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
