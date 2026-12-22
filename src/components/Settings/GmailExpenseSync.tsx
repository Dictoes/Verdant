import { useCallback, useEffect, useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { parseCurrencyToUsdBaseCents, usdBaseCentsToCurrencyAmount } from '../../engine/currency';
import {
  approveGmailCandidate,
  beginGmailConnection,
  dismissGmailCandidate,
  disconnectGmail,
  getGmailConnectionStatus,
  listGmailCandidates,
  markGmailCandidatePosted,
  syncGmail,
  type GmailConnection,
  type GmailExpenseCandidate,
} from '../../services/gmailService';

export function GmailExpenseSync() {
  const {
    mode,
    state,
    formatAmt,
    importGmailTransactions,
    showToast,
  } = useFinance();
  const [connection, setConnection] = useState<GmailConnection | null>(null);
  const [candidates, setCandidates] = useState<GmailExpenseCandidate[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<Record<string, string>>({});
  const [amountEdits, setAmountEdits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);

  const processReadyCandidates = useCallback(
    async (items: GmailExpenseCandidate[]) => {
      const applicable = items.filter(
        (candidate) =>
          candidate.status === 'ready_to_post' &&
          candidate.account_id &&
          state.accounts.some((account) => account.id === candidate.account_id) &&
          Number.isSafeInteger(candidate.amount_cents) &&
          candidate.amount_cents > 0,
      );
      if (applicable.length === 0) return;
      const existingFingerprints = new Set(
        [
          ...state.transactions.map((transaction) => transaction.importHash).filter(Boolean),
          ...(state.deletedTransactionImportHashes ?? []),
        ],
      );
      const existing = applicable.filter((candidate) =>
        existingFingerprints.has(candidate.dedupe_fingerprint),
      );
      const newCandidates = applicable.filter((candidate) =>
        !existingFingerprints.has(candidate.dedupe_fingerprint),
      );
      const importedCount = newCandidates.length > 0
        ? importGmailTransactions(
          newCandidates.map((candidate) => ({
          occurredOn: candidate.occurred_on,
          merchant: candidate.merchant,
          amountCents: candidate.amount_cents,
          categoryName: candidate.category_name,
          accountId: candidate.account_id!,
          dedupeFingerprint: candidate.dedupe_fingerprint,
          })),
        )
        : 0;
      const posted = importedCount === newCandidates.length
        ? applicable
        : existing;
      for (const candidate of posted) {
        await markGmailCandidatePosted(candidate.id);
      }
    },
    [
      importGmailTransactions,
      state.accounts,
      state.deletedTransactionImportHashes,
      state.transactions,
    ],
  );

  useEffect(() => {
    if (mode !== 'neon') return;
    let active = true;
    const load = async () => {
      try {
        const status = await getGmailConnectionStatus();
        if (!active) return;
        setConnection(status.connection);
        if (status.connected) {
          const syncResult = await syncGmail(state.accounts);
          if (!active) return;
          await processReadyCandidates(syncResult.candidates);
        }
        const items = await listGmailCandidates();
        if (active) setCandidates(items);
      } catch (error) {
        if (active) {
          setErrorMessage(error instanceof Error ? error.message : 'Unable to load Gmail sync status.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [mode, processReadyCandidates, state.accounts]);

  const handleConnect = async () => {
    if (!consentChecked) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const authorizationUrl = await beginGmailConnection();
      window.location.assign(authorizationUrl);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to start Google authorization.');
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setBusy(true);
    setErrorMessage(null);
    try {
      const result = await syncGmail(state.accounts);
      await processReadyCandidates(result.candidates);
      setCandidates(await listGmailCandidates());
      const status = await getGmailConnectionStatus();
      setConnection(status.connection);
      showToast(`Gmail sync complete. ${result.scanned} messages checked.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Gmail sync failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setErrorMessage(null);
    try {
      const result = await disconnectGmail();
      setConnection(null);
      setCandidates([]);
      showToast(result.warning ?? 'Google account disconnected.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to disconnect Google account.');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (candidate: GmailExpenseCandidate) => {
    const accountId = selectedAccounts[candidate.id] ?? candidate.account_id ?? '';
    if (!accountId || !state.accounts.some((account) => account.id === accountId)) {
      setErrorMessage('Choose an account that still exists in Verdant.');
      return;
    }
    const editedAmount = amountEdits[candidate.id];
    const amountCents = editedAmount === undefined
      ? candidate.amount_cents
      : parseCurrencyToUsdBaseCents(editedAmount, state.profile.currency);
    if (candidate.source_currency === 'UNKNOWN' && editedAmount === undefined) {
      setErrorMessage(`Confirm the amount in ${state.profile.currency} before recording this charge.`);
      return;
    }
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      setErrorMessage('Enter a valid positive charge amount.');
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    try {
      await approveGmailCandidate(candidate.id, accountId);
      const existing = state.transactions.some(
        (transaction) => transaction.importHash === candidate.dedupe_fingerprint,
      );
      const importedCount = existing ? 0 : importGmailTransactions([{
        occurredOn: candidate.occurred_on,
        merchant: candidate.merchant,
        amountCents,
        categoryName: candidate.category_name,
        accountId,
        dedupeFingerprint: candidate.dedupe_fingerprint,
      }]);
      if (!existing && importedCount !== 1) {
        throw new Error('The charge could not be added to the local ledger. Review your accounts and try again.');
      }
      await markGmailCandidatePosted(candidate.id);
      setCandidates(await listGmailCandidates());
      showToast(`Recorded ${candidate.merchant} in your Verdant ledger.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to record this email charge.');
    } finally {
      setBusy(false);
    }
  };

  const handleDismiss = async (candidateId: string) => {
    setBusy(true);
    setErrorMessage(null);
    try {
      await dismissGmailCandidate(candidateId);
      setCandidates(await listGmailCandidates());
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to dismiss this candidate.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="settings-section" aria-labelledby="gmail-sync-title">
      <div className="settings-section-head">
        <h2 id="gmail-sync-title" className="settings-section-title">Email Expense Sync</h2>
      </div>
      <div className="settings-group gmail-sync-group">
        {mode !== 'neon' ? (
          <div className="gmail-sync-copy">
            Connect a Google account after signing in to your Verdant account.
            Gmail access is not available in Local Sandbox Mode.
          </div>
        ) : loading ? (
          <div className="gmail-sync-copy" role="status">Checking Google connection…</div>
        ) : connection?.google_email ? (
          <>
            <div className="gmail-sync-row">
              <div>
                <div className="settings-row-title">Connected Google account</div>
                <div className="settings-row-desc">{connection.google_email}</div>
                <div className="gmail-sync-copy">
                  Verdant checks email for charge details and records matching charges in this browser's
                  tracked ledger. It does not initiate payments or access bank accounts.
                </div>
                {connection.last_synced_at && (
                  <div className="settings-row-desc">
                    Last synced {new Date(connection.last_synced_at).toLocaleString()}
                  </div>
                )}
              </div>
              <div className="gmail-sync-actions">
                <button type="button" className="btn-pill-cta" disabled={busy} onClick={() => void handleSync()}>
                  {busy ? 'Working…' : 'Sync now'}
                </button>
                <button type="button" className="btn-pill-dark" disabled={busy} onClick={() => void handleDisconnect()}>
                  Disconnect
                </button>
              </div>
            </div>
            {connection.last_sync_error && (
              <p className="gmail-sync-error" role="status">Last sync issue: {connection.last_sync_error}</p>
            )}
            {candidates.length > 0 && (
              <div className="gmail-candidate-list" aria-label="Email charges awaiting review">
                <h3 className="gmail-candidate-heading">Review detected charges</h3>
                {candidates.map((candidate) => (
                  <article className="gmail-candidate" key={candidate.id}>
                    <div className="gmail-candidate-main">
                      <strong>{candidate.merchant}</strong>
                      <span>{formatAmt(candidate.amount_cents)} · {candidate.occurred_on}</span>
                      <small>
                        {candidate.status === 'duplicate' ? 'Possible duplicate, confirm before recording · ' : ''}
                        {candidate.category_name}
                        {candidate.source_currency === 'UNKNOWN'
                          ? ' · email currency unclear; confirm amount'
                          : ` · email currency ${candidate.source_currency}`}
                        {candidate.bank_key ? ` · ${candidate.bank_key.toUpperCase()}` : ''}
                        {candidate.last4 ? ` · card ending ${candidate.last4}` : ''}
                        {` · ${candidate.confidence}% match`}
                      </small>
                    </div>
                    <label className="gmail-candidate-field">
                      <span>Payment account</span>
                      <select
                        className="input-dark"
                        value={selectedAccounts[candidate.id] ?? candidate.account_id ?? ''}
                        onChange={(event) =>
                          setSelectedAccounts((current) => ({ ...current, [candidate.id]: event.target.value }))
                        }
                      >
                        <option value="">Choose account</option>
                        {state.accounts.map((account) => (
                          <option key={account.id} value={account.id}>
                            {account.institutionName} ·•••• {account.last4}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="gmail-candidate-field">
                      <span>Charge amount ({state.profile.currency})</span>
                      <input
                        className="input-dark"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={
                          amountEdits[candidate.id] ??
                          String(usdBaseCentsToCurrencyAmount(candidate.amount_cents, state.profile.currency))
                        }
                        onChange={(event) =>
                          setAmountEdits((current) => ({ ...current, [candidate.id]: event.target.value }))
                        }
                      />
                    </label>
                    <div className="gmail-candidate-actions">
                      <button type="button" className="btn-pill-cta" disabled={busy} onClick={() => void handleApprove(candidate)}>
                        {candidate.status === 'duplicate' ? 'Record anyway' : 'Record charge'}
                      </button>
                      <button type="button" className="btn-pill-dark" disabled={busy} onClick={() => void handleDismiss(candidate.id)}>
                        Dismiss
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="gmail-sync-copy">
              Connect Gmail to detect subscription receipts, purchase receipts, and bank/card alerts.
              Clear matches are recorded automatically; uncertain items wait for your review.
              Verdant stores extracted charge details, not email bodies, and never makes payments.
            </div>
            <label className="gmail-consent">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(event) => setConsentChecked(event.target.checked)}
              />
              <span>
                I authorize Verdant to read Gmail messages for transaction details. I understand this
                requires Google read-only mail access and can be disconnected here.
              </span>
            </label>
            <div className="gmail-sync-actions">
              <button
                type="button"
                className="btn-pill-cta"
                disabled={busy || !consentChecked}
                onClick={() => void handleConnect()}
              >
                Connect Google account
              </button>
            </div>
          </>
        )}
        {errorMessage && <p className="gmail-sync-error" role="alert">{errorMessage}</p>}
      </div>
    </section>
  );
}
