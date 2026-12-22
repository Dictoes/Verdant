import { Archive, Trash2 } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

const SWIPE_THRESHOLD = 72;
const SOFT_DAMP_START = 110;
const MAX_SWIPE_PX = 168;
const EXIT_ANIMATION_MS = 220;

export interface SwipeableTransactionRowProps {
  ariaLabel: string;
  leftLabel?: string;
  leftIcon?: ReactNode;
  leftTone?: 'archive' | 'restore';
  rightLabel?: string;
  rightIcon?: ReactNode;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  children: ReactNode;
}

function applyDamping(rawDelta: number): number {
  const sign = rawDelta < 0 ? -1 : 1;
  const abs = Math.abs(rawDelta);
  if (abs <= SOFT_DAMP_START) {
    return rawDelta;
  }
  const damped = SOFT_DAMP_START + (abs - SOFT_DAMP_START) * 0.35;
  return sign * Math.min(MAX_SWIPE_PX, damped);
}

export function SwipeableTransactionRow({
  ariaLabel,
  leftLabel = 'Archive',
  leftIcon = <Archive size={18} />,
  leftTone = 'archive',
  rightLabel = 'Delete',
  rightIcon = <Trash2 size={18} />,
  onSwipeLeft,
  onSwipeRight,
  children,
}: SwipeableTransactionRowProps) {
  const startPoint = useRef<{ x: number; y: number } | null>(null);
  const axisLock = useRef<'horizontal' | 'vertical' | null>(null);
  const dragOffsetRef = useRef(0);
  const exitTimerRef = useRef<number | null>(null);

  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exiting, setExiting] = useState<'left' | null>(null);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (exiting !== null) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, input, select')) return;

    startPoint.current = { x: event.clientX, y: event.clientY };
    axisLock.current = null;
    dragOffsetRef.current = 0;
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = startPoint.current;
    if (!start || exiting !== null) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;

    if (axisLock.current === null) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        axisLock.current = 'vertical';
        return;
      }
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        axisLock.current = 'horizontal';
        setIsDragging(true);
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture is unavailable in some synthetic test environments.
        }
      } else {
        return;
      }
    }

    if (axisLock.current !== 'horizontal') return;

    const clamped = applyDamping(dx);
    dragOffsetRef.current = clamped;
    setOffsetX(clamped);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = startPoint.current;
    const lockedAxis = axisLock.current;
    startPoint.current = null;
    axisLock.current = null;
    if (!start) return;

    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    const wasDragged = Math.abs(dragOffsetRef.current) > 4;

    dragOffsetRef.current = 0;
    setIsDragging(false);

    if (
      lockedAxis !== 'vertical' &&
      Math.abs(deltaX) >= SWIPE_THRESHOLD &&
      Math.abs(deltaX) > Math.abs(deltaY)
    ) {
      if (deltaX < 0) {
        if (wasDragged) {
          setExiting('left');
          exitTimerRef.current = window.setTimeout(() => {
            exitTimerRef.current = null;
            onSwipeLeft();
          }, EXIT_ANIMATION_MS);
        } else {
          onSwipeLeft();
        }
        return;
      }

      setOffsetX(0);
      onSwipeRight();
      return;
    }

    setOffsetX(0);
  };

  const handlePointerCancel = () => {
    startPoint.current = null;
    axisLock.current = null;
    dragOffsetRef.current = 0;
    setIsDragging(false);
    setOffsetX(0);
  };

  const isSwipingLeft = offsetX < -4 || exiting === 'left';
  const isSwipingRight = offsetX > 4 && exiting === null;
  const leftArmed = offsetX <= -SWIPE_THRESHOLD || exiting === 'left';
  const rightArmed = offsetX >= SWIPE_THRESHOLD && exiting === null;
  const isArmed = leftArmed || rightArmed;

  const swipeState = exiting
    ? 'exiting-left'
    : isSwipingLeft
      ? leftTone
      : isSwipingRight
        ? 'delete'
        : 'idle';

  const backdropToneClass = isSwipingRight
    ? `tone-delete${rightArmed ? ' armed' : ''}`
    : isSwipingLeft
      ? `tone-${leftTone}${leftArmed ? ' armed' : ''}`
      : '';

  const actionOpacity = exiting === 'left' ? 1 : Math.min(1, Math.abs(offsetX) / 56);
  const contentTransform =
    exiting === 'left' ? 'translate3d(-105%, 0, 0)' : `translate3d(${offsetX}px, 0, 0)`;

  return (
    <div
      className={`transaction-swipe-row${isDragging ? ' is-dragging' : ''}${exiting === 'left' ? ' exiting-left' : ''}`}
      role="group"
      aria-label={ariaLabel}
      data-swipe-state={swipeState}
      data-swipe-armed={String(isArmed)}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <div
        className={`transaction-swipe-backdrop ${backdropToneClass}`.trim()}
        aria-hidden="true"
      >
        <span
          className={`transaction-swipe-action delete${rightArmed ? ' armed' : ''}`}
          style={{ opacity: isSwipingRight ? actionOpacity : 0 }}
        >
          <span className="transaction-swipe-action-icon">{rightIcon}</span>
          <span>{rightLabel}</span>
        </span>
        <span
          className={`transaction-swipe-action ${leftTone}${leftArmed ? ' armed' : ''}`}
          style={{ opacity: isSwipingLeft ? actionOpacity : 0 }}
        >
          <span>{leftLabel}</span>
          <span className="transaction-swipe-action-icon">{leftIcon}</span>
        </span>
      </div>
      <div
        className={`transaction-swipe-content${isDragging ? ' is-dragging' : ''}${exiting === 'left' ? ' exiting-left' : ''}`}
        style={{ transform: contentTransform }}
      >
        {children}
      </div>
    </div>
  );
}
