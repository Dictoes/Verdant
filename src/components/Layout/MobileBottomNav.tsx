import { Landmark, LayoutGrid, Plus, ReceiptText, Sparkles } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useFinance, type NavTab } from '../../context/FinanceContext';
import type { BankKey } from '../../engine/types';
import { BankEmblem } from '../BankLogos/BankLogo';
import { CardPreviewModal } from '../Modals/CardPreviewModal';

type DeckItem =
  | { kind: 'account'; id: string; bankKey: BankKey; label: string }
  | { kind: 'add'; id: string; label: string };

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function MobileBottomNav() {
  const {
    state,
    activeTab,
    setActiveTab,
    selectBankCard,
    setConnectBankOpen,
    snapshot,
  } = useFinance();

  const [deckOpen, setDeckOpen] = useState(false);
  const [previewAccountId, setPreviewAccountId] = useState<string | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const dragStartXRef = useRef<number | null>(null);
  const dragStartFocusRef = useRef(0);
  const didDragRef = useRef(false);
  const lastWheelAtRef = useRef(0);

  const alertCount = snapshot.alerts.length;

  const deckItems: DeckItem[] = [
    ...state.accounts.map((acc) => ({
      kind: 'account' as const,
      id: acc.id,
      bankKey: acc.bankKey,
      label: `${acc.institutionName} ${acc.accountName}`,
    })),
    {
      kind: 'add' as const,
      id: '__add-bank__',
      label: state.accounts.length === 0 ? 'Connect bank account' : 'Connect another bank',
    },
  ];

  const count = deckItems.length;
  const maxIndex = Math.max(0, count - 1);

  useEffect(() => {
    if (!deckOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDeckOpen(false);
        setHoveredIdx(null);
      } else if (e.key === 'ArrowRight') {
        setHasInteracted(true);
        setHoveredIdx(null);
        setFocusIndex((prev) => clamp(Math.round(prev) + 1, 0, maxIndex));
      } else if (e.key === 'ArrowLeft') {
        setHasInteracted(true);
        setHoveredIdx(null);
        setFocusIndex((prev) => clamp(Math.round(prev) - 1, 0, maxIndex));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deckOpen, maxIndex]);

  const toggleDeck = () => {
    setDeckOpen((prev) => {
      const next = !prev;
      if (next) {
        setFocusIndex((count - 1) / 2);
        setHasInteracted(false);
      }
      setHoveredIdx(null);
      setIsDragging(false);
      didDragRef.current = false;
      return next;
    });
  };

  const closeDeck = () => {
    setDeckOpen(false);
    setHoveredIdx(null);
    setIsDragging(false);
    didDragRef.current = false;
  };

  const go = (tab: NavTab) => {
    closeDeck();
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectItem = (item: DeckItem) => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    closeDeck();
    if (item.kind === 'add') {
      setConnectBankOpen(true);
      return;
    }
    selectBankCard(item.id);
    setPreviewAccountId(item.id);
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!deckOpen || count <= 1) return;
    const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(rawDelta) < 2) return;
    const now = Date.now();
    if (now - lastWheelAtRef.current < 85) return;
    lastWheelAtRef.current = now;
    setHasInteracted(true);
    setHoveredIdx(null);
    const step = rawDelta > 0 ? 1 : -1;
    setFocusIndex((prev) => clamp(Math.round(prev) + step, 0, maxIndex));
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!deckOpen || count <= 1) return;
    dragStartXRef.current = e.clientX;
    dragStartFocusRef.current = focusIndex;
    didDragRef.current = false;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null || !deckOpen) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 8) {
      didDragRef.current = true;
      setIsDragging(true);
      setHasInteracted(true);
      setHoveredIdx(null);
      setFocusIndex(clamp(dragStartFocusRef.current - dx / 44, 0, maxIndex));
    }
  };

  const handlePointerUp = () => {
    if (dragStartXRef.current === null) return;
    dragStartXRef.current = null;
    if (didDragRef.current) {
      setIsDragging(false);
      setFocusIndex((prev) => clamp(Math.round(prev), 0, maxIndex));
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    }
  };

  const focusedIdx = hoveredIdx !== null ? hoveredIdx : Math.round(focusIndex);

  const deckPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <>
            <div
              className={`card-deck-backdrop ${deckOpen ? 'open' : ''}`}
              onClick={closeDeck}
              onWheel={handleWheel}
              aria-hidden={!deckOpen}
            />

            <div
              className={`card-deck-stage ${deckOpen ? 'open' : ''} ${isDragging ? 'dragging' : ''}`}
              role="menu"
              aria-label="Connected bank accounts"
              aria-hidden={!deckOpen}
              onWheel={handleWheel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {deckItems.map((item, i) => {
                const d = i - focusIndex;
                const isFocused = deckOpen && focusedIdx === i;
                const partX =
                  deckOpen && !isFocused ? (i < focusedIdx ? -8 : 8) : 0;
                const xPos = d * 42 + partX;
                const angle = isFocused ? d * 3 : clamp(d * 11, -34, 34);
                const yArc = Math.min(26, d * d * 2.8) + (isFocused ? -14 : 0);
                const scale = isFocused ? 1.16 : Math.max(0.84, 1 - Math.abs(d) * 0.055);
                const visibleInFan = Math.abs(d) <= 3.6;

                const style: CSSProperties = {
                  zIndex: isFocused ? 40 : Math.max(1, 30 - Math.round(Math.abs(d) * 5)),
                  opacity: deckOpen && visibleInFan ? 1 : 0,
                  pointerEvents: deckOpen && visibleInFan ? 'auto' : 'none',
                  transform: deckOpen
                    ? `translate3d(${xPos.toFixed(1)}px, ${yArc.toFixed(1)}px, 0) rotate(${angle.toFixed(1)}deg) scale(${scale.toFixed(3)})`
                    : 'translate3d(0px, 42px, 0) rotate(0deg) scale(0.45)',
                  transition: isDragging ? 'none' : undefined,
                  transitionDelay: hasInteracted
                    ? '0ms'
                    : deckOpen
                      ? `${i * 24}ms`
                      : `${(count - 1 - i) * 14}ms`,
                };

                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    className={`card-deck-card ${
                      item.kind === 'account' ? `mesh-${item.bankKey}` : 'card-deck-empty'
                    } ${isFocused ? 'lifted' : ''}`}
                    style={style}
                    onClick={() => handleSelectItem(item)}
                    onMouseEnter={() => {
                      if (!isDragging) {
                        setHasInteracted(true);
                        setHoveredIdx(i);
                      }
                    }}
                    onFocus={() => {
                      setHasInteracted(true);
                      setHoveredIdx(i);
                    }}
                    onBlur={() => setHoveredIdx(null)}
                    aria-label={item.label}
                    tabIndex={deckOpen ? 0 : -1}
                  >
                    {item.kind === 'account' ? (
                      <span className="card-deck-logo-wrap">
                        <BankEmblem bankKey={item.bankKey} size={22} />
                      </span>
                    ) : (
                      <Plus size={18} strokeWidth={2.4} />
                    )}
                  </button>
                );
              })}
            </div>
          </>,
          document.body,
        )
      : null;

  return (
    <>
      {deckPortal}

      <CardPreviewModal
        accountId={previewAccountId}
        onClose={() => setPreviewAccountId(null)}
      />

      <nav
        className={`mobile-bottom-nav ${deckOpen ? 'deck-open' : ''}`}
        aria-label="Mobile bottom navigation"
      >
        <button
          id="mobile-nav-home"
          type="button"
          className={`mobile-bottom-item ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => go('home')}
          aria-current={activeTab === 'home' ? 'page' : undefined}
        >
          <LayoutGrid size={18} strokeWidth={activeTab === 'home' ? 2.2 : 1.8} />
          <span>Overview</span>
        </button>

        <button
          id="mobile-nav-accounts"
          type="button"
          className={`mobile-bottom-item ${activeTab === 'accounts' ? 'active' : ''}`}
          onClick={() => go('accounts')}
          aria-current={activeTab === 'accounts' ? 'page' : undefined}
        >
          <span className="mobile-nav-icon-wrap">
            <Landmark size={18} strokeWidth={activeTab === 'accounts' ? 2.2 : 1.8} />
            {alertCount > 0 && <span className="mobile-nav-dot" aria-label={`${alertCount} alerts`} />}
          </span>
          <span>Accounts</span>
        </button>

        <button
          id="mobile-nav-record"
          type="button"
          className="mobile-bottom-fab-wrap"
          onClick={toggleDeck}
          aria-label={deckOpen ? 'Close bank card deck' : 'Open bank card deck'}
          aria-expanded={deckOpen}
        >
          <span className={`mobile-bottom-fab ${deckOpen ? 'open' : ''}`}>
            <Plus size={19} strokeWidth={2.4} />
          </span>
        </button>

        <button
          id="mobile-nav-ledger"
          type="button"
          className={`mobile-bottom-item ${activeTab === 'ledger' ? 'active' : ''}`}
          onClick={() => go('ledger')}
          aria-current={activeTab === 'ledger' ? 'page' : undefined}
        >
          <ReceiptText size={18} strokeWidth={activeTab === 'ledger' ? 2.2 : 1.8} />
          <span>Ledger</span>
        </button>

        <button
          id="mobile-nav-coach"
          type="button"
          className={`mobile-bottom-item ${activeTab === 'coach' ? 'active' : ''}`}
          onClick={() => go('coach')}
          aria-current={activeTab === 'coach' ? 'page' : undefined}
        >
          <Sparkles size={18} strokeWidth={activeTab === 'coach' ? 2.2 : 1.8} />
          <span>AI Coach</span>
        </button>
      </nav>
    </>
  );
}
