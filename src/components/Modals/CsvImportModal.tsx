import { Upload, X } from 'lucide-react';
import { useMemo, useState, type ChangeEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  autoDetectCsvMapping,
  normalizeCsvRows,
  parseCsvText,
  SAMPLE_BANK_CSV,
  type CsvColumnMapping,
} from '../../engine/csvParser';

export function CsvImportModal() {
  const {
    state,
    csvImportOpen,
    setCsvImportOpen,
    setConnectBankOpen,
    importCsvTransactions,
    formatAmt,
    showToast,
  } = useFinance();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [rawCsv, setRawCsv] = useState(SAMPLE_BANK_CSV);
  const [targetAccountId, setTargetAccountId] = useState(() => state.accounts[0]?.id ?? '');
  const [mappingOverride, setMappingOverride] = useState<CsvColumnMapping | null>(null);

  const effectiveTargetAccountId = state.accounts.some((a) => a.id === targetAccountId)
    ? targetAccountId
    : (state.accounts[0]?.id ?? '');

  const parsed = useMemo(() => parseCsvText(rawCsv), [rawCsv]);
  const mapping = useMemo(
    () => mappingOverride ?? autoDetectCsvMapping(parsed.headers),
    [mappingOverride, parsed.headers],
  );

  const existingHashes = useMemo(
    () =>
      new Set([
        ...(state.transactions.map((t) => t.importHash).filter(Boolean) as string[]),
        ...(state.deletedTransactionImportHashes ?? []),
      ]),
    [state.deletedTransactionImportHashes, state.transactions],
  );

  const normalizedRows = useMemo(
    () => normalizeCsvRows(parsed, mapping, existingHashes),
    [parsed, mapping, existingHashes],
  );

  const readyRows = normalizedRows.filter((r) => r.valid && !r.isDuplicate);
  const dupCount = normalizedRows.filter((r) => r.valid && r.isDuplicate).length;

  if (!csvImportOpen) return null;

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawCsv(reader.result);
        setMappingOverride(null);
        setStep(2);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    const count = importCsvTransactions(
      readyRows.map((r) => ({
        occurredOn: r.occurredOn,
        merchant: r.merchant,
        amountCents: r.amountCents,
        type: r.type,
        categoryName: r.categoryName,
        importHash: r.importHash,
      })),
      effectiveTargetAccountId,
    );
    showToast(`Imported ${count} CSV entries · ${dupCount} duplicate(s) skipped`);
    setStep(1);
    setCsvImportOpen(false);
  };

  return (
    <div className="modal-overlay" onClick={() => setCsvImportOpen(false)}>
      <div className="modal-box wide fade-in" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '0.85rem',
            marginBottom: '1rem',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--ink)' }}>
              Smart CSV Statement Sync
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Step {step} of 3 · RFC-4180 parser, auto-categorizer &amp; duplicate hash protection
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCsvImportOpen(false)}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close CSV wizard"
          >
            <X size={16} />
          </button>
        </div>

        {/* Stepper Indicator */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem', fontSize: '0.75rem' }}>
          <span className={`status-pill ${step >= 1 ? 'positive' : 'neutral'}`}>1. Upload CSV</span>
          <span className={`status-pill ${step >= 2 ? 'positive' : 'neutral'}`}>2. Map Columns</span>
          <span className={`status-pill ${step >= 3 ? 'positive' : 'neutral'}`}>3. Review &amp; Sync</span>
        </div>

        {state.accounts.length === 0 ? (
          <div className="empty-state-card">
            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ink)' }}>
              Connect a bank or wallet before importing
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', maxWidth: 360 }}>
              Choose a target account for your imported CSV statement so Verdant can sync its balance accurately.
            </p>
            <button
              type="button"
              className="btn-pill-cta"
              onClick={() => {
                setCsvImportOpen(false);
                setConnectBankOpen(true);
              }}
            >
              Connect Bank / Wallet First
            </button>
          </div>
        ) : (
        <>
        {step === 1 && (
          <div className="stack-sm">
            <div>
              <label className="field-label" htmlFor="csv-target-account">
                Target Account
              </label>
              <select
                id="csv-target-account"
                className="input-dark"
                value={effectiveTargetAccountId}
                onChange={(e) => setTargetAccountId(e.target.value)}
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.institutionName} · {a.accountName} (•••• {a.last4})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <label className="btn-pill-dark" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                <span>Choose .csv file</span>
                <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} hidden />
              </label>
              <button
                type="button"
                className="btn-pill-dark"
                onClick={() => {
                  setRawCsv(SAMPLE_BANK_CSV);
                  setMappingOverride(null);
                }}
              >
                Load Sample Bank CSV
              </button>
            </div>

            <div>
              <label className="field-label" htmlFor="csv-raw-textarea">
                CSV Content Preview (editable)
              </label>
              <textarea
                id="csv-raw-textarea"
                className="input-dark tabular-num"
                rows={5}
                value={rawCsv}
                onChange={(e) => {
                  setRawCsv(e.target.value);
                  setMappingOverride(null);
                }}
                style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="btn-pill-dark" onClick={() => setCsvImportOpen(false)}>
                Cancel
              </button>
              <button
                id="csv-next-step2"
                type="button"
                className="btn-pill-cta"
                disabled={parsed.headers.length === 0}
                onClick={() => setStep(2)}
              >
                Next: Map Columns
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="stack-sm">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.75rem' }}>
              <div>
                <label className="field-label" htmlFor="map-date-col">
                  Date Column
                </label>
                <select
                  id="map-date-col"
                  className="input-dark"
                  value={mapping.dateCol}
                  onChange={(e) =>
                    setMappingOverride({ ...mapping, dateCol: Number(e.target.value) })
                  }
                >
                  {parsed.headers.map((h, i) => (
                    <option key={h + i} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="map-merchant-col">
                  Description / Merchant
                </label>
                <select
                  id="map-merchant-col"
                  className="input-dark"
                  value={mapping.merchantCol}
                  onChange={(e) =>
                    setMappingOverride({ ...mapping, merchantCol: Number(e.target.value) })
                  }
                >
                  {parsed.headers.map((h, i) => (
                    <option key={h + i} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="map-amount-col">
                  Amount Column
                </label>
                <select
                  id="map-amount-col"
                  className="input-dark"
                  value={mapping.amountCol}
                  onChange={(e) =>
                    setMappingOverride({ ...mapping, amountCol: Number(e.target.value) })
                  }
                >
                  {parsed.headers.map((h, i) => (
                    <option key={h + i} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              Detected {parsed.rows.length} rows. Ready to auto-categorize and check duplicate hashes.
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
              <button type="button" className="btn-pill-dark" onClick={() => setStep(1)}>
                Back
              </button>
              <button
                id="csv-next-step3"
                type="button"
                className="btn-pill-cta"
                onClick={() => setStep(3)}
              >
                Next: Review &amp; Deduplicate
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="stack-sm">
            <div className="table-wrap desktop-table-only">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Merchant</th>
                    <th>Auto-Category</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {normalizedRows.map((r) => (
                    <tr
                      key={r.rowIndex}
                      style={
                        r.isDuplicate
                          ? { backgroundColor: 'var(--coral-soft)', opacity: 0.78 }
                          : undefined
                      }
                    >
                      <td className="tabular-num" style={{ color: 'var(--ink-muted)' }}>
                        {r.occurredOn}
                      </td>
                      <td
                        style={{
                          fontWeight: 500,
                          color: 'var(--ink)',
                          textDecoration: r.isDuplicate ? 'line-through' : 'none',
                        }}
                      >
                        {r.merchant}
                      </td>
                      <td>
                        <span className="status-pill neutral">{r.categoryName}</span>
                      </td>
                      <td
                        className="tabular-num"
                        style={{
                          textAlign: 'right',
                          fontWeight: 600,
                          color: r.type === 'income' ? 'var(--emerald)' : 'var(--ink)',
                        }}
                      >
                        {r.type === 'income'
                          ? formatAmt(r.amountCents, { showPlus: true })
                          : formatAmt(-r.amountCents)}
                      </td>
                      <td>
                        {!r.valid ? (
                          <span className="status-pill critical">{r.error}</span>
                        ) : r.isDuplicate ? (
                          <span className="status-pill critical">Duplicate Blocked</span>
                        ) : (
                          <span className="status-pill positive">Validated</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-feed-only mobile-feed-wrap">
              {normalizedRows.map((r) => (
                <div
                  key={r.rowIndex}
                  className="mobile-feed-row"
                  style={
                    r.isDuplicate
                      ? { backgroundColor: 'var(--coral-soft)', opacity: 0.78 }
                      : undefined
                  }
                >
                  <div className="mobile-feed-left">
                    <div
                      className="mobile-feed-title"
                      style={{ textDecoration: r.isDuplicate ? 'line-through' : 'none' }}
                    >
                      {r.merchant}
                    </div>
                    <div className="mobile-feed-meta">
                      <span className="tabular-num">{r.occurredOn}</span>
                      <span>·</span>
                      <span className="status-pill neutral">{r.categoryName}</span>
                    </div>
                    <div className="mobile-feed-meta">
                      {!r.valid ? (
                        <span className="status-pill critical">{r.error}</span>
                      ) : r.isDuplicate ? (
                        <span className="status-pill critical">Duplicate Blocked</span>
                      ) : (
                        <span className="status-pill positive">Validated</span>
                      )}
                    </div>
                  </div>
                  <div className="mobile-feed-right">
                    <span
                      className="mobile-feed-amount tabular-num"
                      style={{ color: r.type === 'income' ? 'var(--emerald)' : 'var(--ink)' }}
                    >
                      {r.type === 'income'
                        ? formatAmt(r.amountCents, { showPlus: true })
                        : formatAmt(-r.amountCents)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                {readyRows.length} validated row(s) ready · {dupCount} duplicate hash skipped
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn-pill-dark" onClick={() => setStep(2)}>
                  Back
                </button>
                <button
                  id="csv-confirm-import"
                  type="button"
                  className="btn-pill-cta"
                  disabled={readyRows.length === 0}
                  onClick={handleConfirmImport}
                >
                  Sync {readyRows.length} Entries
                </button>
              </div>
            </div>
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
}
