import { useEffect, useRef } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  getGmailConnectionStatus,
  markGmailCandidatePosted,
  syncGmail,
} from '../../services/gmailService';

const SYNC_INTERVAL_MS = 15 * 60 * 1000;

export function GmailAutoSync() {
  const { authLoading, authUser, mode, state, importGmailTransactions } = useFinance();
  const accountsRef = useRef(state.accounts);
  const transactionsRef = useRef(state.transactions);
  const deletedHashesRef = useRef(state.deletedTransactionImportHashes ?? []);
  const importRef = useRef(importGmailTransactions);
  const runningRef = useRef(false);

  useEffect(() => {
    accountsRef.current = state.accounts;
    transactionsRef.current = state.transactions;
    deletedHashesRef.current = state.deletedTransactionImportHashes ?? [];
    importRef.current = importGmailTransactions;
  }, [
    state.accounts,
    state.deletedTransactionImportHashes,
    state.transactions,
    importGmailTransactions,
  ]);

  useEffect(() => {
    if (authLoading || mode !== 'neon' || !authUser || authUser.provider !== 'neon') return;
    let active = true;

    const syncIfConnected = async () => {
      if (runningRef.current || document.visibilityState === 'hidden') return;
      runningRef.current = true;
      try {
        const status = await getGmailConnectionStatus();
        if (!active || !status.connected) return;
        const result = await syncGmail(accountsRef.current);
        if (!active) return;
        const ready = result.candidates.filter(
          (candidate) =>
            candidate.status === 'ready_to_post' &&
            candidate.account_id &&
            accountsRef.current.some((account) => account.id === candidate.account_id) &&
            Number.isSafeInteger(candidate.amount_cents) &&
            candidate.amount_cents > 0,
        );
        if (ready.length === 0) return;

        const existingFingerprints = new Set(
          [
            ...transactionsRef.current.map((transaction) => transaction.importHash).filter(Boolean),
            ...deletedHashesRef.current,
          ],
        );
        const existing = ready.filter((candidate) =>
          existingFingerprints.has(candidate.dedupe_fingerprint),
        );
        const newCandidates = ready.filter((candidate) =>
          !existingFingerprints.has(candidate.dedupe_fingerprint),
        );
        const importedCount = newCandidates.length > 0
          ? importRef.current(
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
        const posted = importedCount === newCandidates.length ? ready : existing;
        for (const candidate of posted) {
          if (!active) return;
          await markGmailCandidatePosted(candidate.id);
        }
      } catch (error) {
        console.error('Automatic Gmail sync failed', error);
      } finally {
        runningRef.current = false;
      }
    };

    void syncIfConnected();
    const intervalId = window.setInterval(() => void syncIfConnected(), SYNC_INTERVAL_MS);
    window.addEventListener('focus', syncIfConnected);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncIfConnected);
    };
  }, [authLoading, authUser, mode]);

  return null;
}
