import { Camera, Loader2, SendHorizontal, Zap } from 'lucide-react';
import {
  Fragment,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  CURRENCY_LIST,
  convertCurrencyCentsToUsdBaseCents,
  parseCurrencyToUsdBaseCents,
} from '../../engine/currency';
import { parseQuickLogInput } from '../../engine/quickLogParser';
import type { CurrencyCode } from '../../engine/types';
import { scanReceiptWithAi } from '../../services/financeService';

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

async function compressImageForScan(
  file: File,
): Promise<{ imageBase64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  const allowed: Array<'image/jpeg' | 'image/png' | 'image/webp'> = [
    'image/jpeg',
    'image/png',
    'image/webp',
  ];
  const fallbackMime = allowed.includes(file.type as 'image/jpeg' | 'image/png' | 'image/webp')
    ? (file.type as 'image/jpeg' | 'image/png' | 'image/webp')
    : 'image/jpeg';

  const readAsDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.readAsDataURL(blob);
    });

  const dataUrl = await readAsDataUrl(file);
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return {
      imageBase64: dataUrl.replace(/^data:[^;]+;base64,/, ''),
      mimeType: fallbackMime,
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round((img.width || 1) * scale));
      const h = Math.max(1, Math.round((img.height || 1) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          imageBase64: dataUrl.replace(/^data:[^;]+;base64,/, ''),
          mimeType: fallbackMime,
        });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const compressed = canvas.toDataURL('image/jpeg', 0.82);
      resolve({
        imageBase64: compressed.replace(/^data:image\/jpeg;base64,/, ''),
        mimeType: 'image/jpeg',
      });
    };
    img.onerror = () => {
      resolve({
        imageBase64: dataUrl.replace(/^data:[^;]+;base64,/, ''),
        mimeType: fallbackMime,
      });
    };
    img.src = dataUrl;
  });
}

interface PendingReceipt {
  merchant: string;
  amount: string;
  currency: CurrencyCode;
  type: 'expense' | 'income';
  categoryName: string;
  accountId: string;
  occurredOn: string;
  confidence: 'high' | 'medium' | 'low';
  modelUsed?: string;
}

export function QuickLogBar() {
  const {
    state,
    activeTab,
    quickLogImpactHtml,
    dismissQuickLogImpact,
    quickLogAffordability,
    dismissQuickLogAffordability,
    runQuickLogCommand,
    addTransaction,
    setConnectBankOpen,
    updateCoachQuota,
    formatAmt,
    showToast,
  } = useFinance();
  const [inputValue, setInputValue] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [pendingReceipt, setPendingReceipt] = useState<PendingReceipt | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsedPreview = useMemo(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) return null;
    const action = parseQuickLogInput(trimmed);
    if (!action) return null;
    const usdCents = convertCurrencyCentsToUsdBaseCents(action.amountCents, state.profile.currency);
    const amtLabel = formatAmt(usdCents);

    if (action.kind === 'affordability') {
      return {
        badge: 'Afford Check',
        text: `Can I afford ${action.label} (${amtLabel})?`,
      };
    }
    if (action.kind === 'transfer') {
      return {
        badge: 'Transfer',
        text: `${amtLabel} → ${action.toAccountHint}`,
      };
    }
    if (action.kind === 'lending') {
      return {
        badge: 'IOU',
        text: `${amtLabel} lent to ${action.person}`,
      };
    }
    if (action.kind === 'bill_settlement') {
      return {
        badge: 'Bill Paid',
        text: `${action.billHint} · ${amtLabel}`,
      };
    }
    return {
      badge: action.type === 'income' ? 'Income' : 'Expense',
      text: `${action.merchant} (${action.categoryName}) · ${amtLabel}${action.accountHint ? ` · ${action.accountHint.toUpperCase()}` : ''}`,
    };
  }, [inputValue, state.profile.currency, formatAmt]);

  // Hide on AI Coach and Settings pages to keep screens focused & spacious on mobile
  if (activeTab === 'coach' || activeTab === 'settings') {
    return null;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) {
      if (state.accounts.length === 0) {
        showToast('Add a bank or wallet first, then type e.g. Coffee 150');
        setConnectBankOpen(true);
      } else {
        setShowHint(true);
        inputRef.current?.focus();
      }
      return;
    }
    setShowHint(false);
    runQuickLogCommand(trimmed);
    setInputValue('');
  };

  const handleScanClick = () => {
    if (scanning) return;
    if (state.accounts.length === 0) {
      showToast('Add a bank or wallet account before scanning a receipt');
      setConnectBankOpen(true);
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      showToast('Please select a JPG, PNG, or WebP screenshot');
      return;
    }

    setScanning(true);
    try {
      const { imageBase64, mimeType } = await compressImageForScan(file);
      const defaultDate = `${state.activeMonth}-${String(state.dayOfMonth).padStart(2, '0')}`;
      const result = await scanReceiptWithAi({
        imageBase64,
        mimeType,
        defaultCurrency: state.profile.currency,
        defaultDate,
      });

      if (result.quota) {
        updateCoachQuota(result.quota);
      }

      if (result.error || !result.receipt) {
        showToast(result.error ?? 'Could not read receipt image');
        return;
      }

      const r = result.receipt;
      const matchedAcc = r.bankHint
        ? state.accounts.find(
            (a) =>
              a.bankKey === r.bankHint ||
              a.institutionName.toLowerCase().includes(r.bankHint) ||
              a.accountName.toLowerCase().includes(r.bankHint),
          )
        : undefined;

      setPendingReceipt({
        merchant: r.merchant,
        amount: String(r.amount),
        currency: r.currency,
        type: r.type,
        categoryName: r.categoryName,
        accountId: matchedAcc?.id ?? state.accounts[0]?.id ?? '',
        occurredOn: r.occurredOn,
        confidence: r.confidence,
        modelUsed: result.modelUsed,
      });
    } catch {
      showToast('Could not process that image file');
    } finally {
      setScanning(false);
    }
  };

  const handleConfirmReceipt = (e: FormEvent) => {
    e.preventDefault();
    if (!pendingReceipt) return;
    const usdCents = parseCurrencyToUsdBaseCents(pendingReceipt.amount, pendingReceipt.currency);
    if (usdCents <= 0 || !pendingReceipt.accountId) {
      showToast('Enter a valid amount and select an account');
      return;
    }
    addTransaction({
      type: pendingReceipt.type,
      merchant: pendingReceipt.merchant.trim() || 'Scanned Receipt',
      amountCents: usdCents,
      categoryName: pendingReceipt.categoryName,
      accountId: pendingReceipt.accountId,
      occurredOn: pendingReceipt.occurredOn,
    });
    setPendingReceipt(null);
  };

  const verdictStyle =
    quickLogAffordability?.verdict === 'comfortable'
      ? { pill: 'positive', label: 'Comfortable' }
      : quickLogAffordability?.verdict === 'stretch'
        ? { pill: 'warning', label: 'Tight' }
        : { pill: 'critical', label: 'Skip for now' };

  return (
    <div className="quick-log-strip">
      <div className="quick-log-inner">
        <form onSubmit={handleSubmit} className="quick-log-form">
          <div className="quick-log-input-wrap">
            <Zap size={15} style={{ color: 'var(--accent-mid)', flexShrink: 0 }} aria-hidden="true" />
            <input
              ref={inputRef}
              id="quick-log-input"
              type="text"
              className="quick-log-input"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (showHint && e.target.value.trim()) setShowHint(false);
              }}
              placeholder='Log "Coffee 150" or "afford 3500 shoes"'
              aria-label="Quick log transaction, transfer, or affordability check"
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            style={{ display: 'none' }}
            aria-hidden="true"
          />
          <button
            id="quick-log-scan-btn"
            type="button"
            className="btn-pill-dark quick-log-scan-btn"
            onClick={handleScanClick}
            disabled={scanning}
            aria-label="Scan receipt or transfer screenshot"
            title="Scan receipt or GCash / Maya / BPI screenshot"
          >
            {scanning ? <Loader2 size={15} className="spin-slow" /> : <Camera size={15} />}
          </button>
          <button
            id="quick-log-submit"
            type="submit"
            className="btn-pill-cta quick-log-submit-btn"
            aria-label="Quick log"
            title="Quick log"
          >
            <SendHorizontal size={15} />
          </button>
        </form>

        {parsedPreview && (
          <div className="quick-log-preview fade-in" role="status" aria-live="polite">
            <span className="impact-badge">{parsedPreview.badge}</span>
            <span className="quick-log-preview-text">{parsedPreview.text}</span>
          </div>
        )}

        {showHint && !parsedPreview && (
          <div className="quick-log-hint fade-in" role="note">
            <span>
              Try <strong>Coffee 150</strong>, <strong>Salary 25000</strong>,{' '}
              <strong>Transfer 500 to GoTyme</strong>, or <strong>afford 3500 shoes</strong>.
            </span>
            <button
              type="button"
              onClick={() => setShowHint(false)}
              style={{
                background: 'transparent',
                border: 0,
                color: 'var(--ink-muted)',
                fontSize: '0.72rem',
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              Got it
            </button>
          </div>
        )}

        {pendingReceipt && (
          <form
            id="receipt-confirm-card"
            onSubmit={handleConfirmReceipt}
            className="receipt-confirm-card fade-in"
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span className="impact-badge">Scanned Receipt</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                  Confidence: {pendingReceipt.confidence}
                  {pendingReceipt.modelUsed ? ` · ${pendingReceipt.modelUsed}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPendingReceipt(null)}
                style={{ background: 'transparent', border: 0, color: 'var(--ink-muted)', fontSize: '0.74rem', fontWeight: 600 }}
              >
                Cancel
              </button>
            </div>

            <div className="receipt-confirm-grid">
              <input
                aria-label="Scanned merchant"
                className="input-dark"
                style={{ height: 34, fontSize: '0.78rem' }}
                value={pendingReceipt.merchant}
                onChange={(e) => setPendingReceipt({ ...pendingReceipt, merchant: e.target.value })}
                placeholder="Merchant"
              />
              <div style={{ display: 'flex', gap: '0.35rem' }}>
                <select
                  aria-label="Scanned currency"
                  className="input-dark"
                  style={{ width: 78, height: 34, fontSize: '0.76rem', padding: '0 0.35rem' }}
                  value={pendingReceipt.currency}
                  onChange={(e) =>
                    setPendingReceipt({
                      ...pendingReceipt,
                      currency: e.target.value as CurrencyCode,
                    })
                  }
                >
                  {CURRENCY_LIST.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Scanned amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input-dark tabular-num"
                  style={{ flex: 1, height: 34, fontSize: '0.78rem' }}
                  value={pendingReceipt.amount}
                  onChange={(e) => setPendingReceipt({ ...pendingReceipt, amount: e.target.value })}
                />
              </div>
              <select
                aria-label="Scanned account"
                className="input-dark"
                style={{ height: 34, fontSize: '0.78rem' }}
                value={pendingReceipt.accountId}
                onChange={(e) => setPendingReceipt({ ...pendingReceipt, accountId: e.target.value })}
              >
                {state.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.institutionName} ({acc.accountName})
                  </option>
                ))}
              </select>
              <select
                aria-label="Scanned type"
                className="input-dark"
                style={{ height: 34, fontSize: '0.78rem' }}
                value={pendingReceipt.type}
                onChange={(e) =>
                  setPendingReceipt({
                    ...pendingReceipt,
                    type: e.target.value === 'income' ? 'income' : 'expense',
                  })
                }
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                {pendingReceipt.categoryName} · {pendingReceipt.occurredOn}
              </span>
              <button type="submit" className="btn-pill-cta" style={{ padding: '0.36rem 0.9rem', fontSize: '0.78rem' }}>
                Confirm &amp; Log
              </button>
            </div>
          </form>
        )}

        {quickLogAffordability && (
          <div id="quick-log-afford-banner" className="impact-banner fade-in" role="status">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
              <span className={`status-pill ${verdictStyle.pill}`}>{verdictStyle.label}</span>
              <span className="tabular-num" style={{ color: 'var(--ink-secondary)', fontSize: '0.78rem', lineHeight: 1.45 }}>
                <strong>{quickLogAffordability.label}</strong> ({formatAmt(quickLogAffordability.purchaseCents)}): Safe to Spend{' '}
                <strong>{formatAmt(quickLogAffordability.safeToSpendBeforeCents)}</strong> →{' '}
                <strong style={{ color: quickLogAffordability.remainingBufferCents < 0 ? 'var(--coral-text)' : 'var(--accent-mid)' }}>
                  {formatAmt(quickLogAffordability.remainingBufferCents)}
                </strong>
                {' '}· Projected month-end: {formatAmt(quickLogAffordability.projectedEndOfMonthAfterCents, { compact: true })}
              </span>
            </div>
            <button
              type="button"
              onClick={dismissQuickLogAffordability}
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

        {quickLogImpactHtml && (
          <div id="quick-log-impact-banner" className="impact-banner fade-in">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', minWidth: 0 }}>
              <span className="impact-badge">Logged</span>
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
