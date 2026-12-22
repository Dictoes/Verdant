import type { VirtualAccount } from '../engine/types';

export interface GmailConnection {
  google_email: string;
  last_synced_at: string | null;
  last_sync_error: string | null;
  connected_at: string;
}

export interface GmailExpenseCandidate {
  id: string;
  dedupe_fingerprint: string;
  merchant: string;
  amount_cents: number;
  source_currency: string;
  occurred_on: string;
  category_name: string;
  bank_key: string | null;
  last4: string | null;
  account_id: string | null;
  confidence: number;
  status: 'pending_review' | 'ready_to_post' | 'duplicate';
}

async function invoke<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(`/api/gmail/${name}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json() as { error?: string } & Record<string, unknown>;
  if (!response.ok) {
    throw new Error(data.error ?? `Gmail request failed (${response.status}).`);
  }
  return data as T;
}

export async function getGmailConnectionStatus(): Promise<{
  connected: boolean;
  connection: GmailConnection | null;
}> {
  return invoke('status');
}

export async function beginGmailConnection(): Promise<string> {
  const data = await invoke<{ authorizationUrl: string }>('connect');
  const url = new URL(data.authorizationUrl);
  if (url.protocol !== 'https:' || url.hostname !== 'accounts.google.com') {
    throw new Error('Google returned an invalid authorization URL.');
  }
  return url.toString();
}

export async function disconnectGmail(): Promise<{ warning: string | null }> {
  return invoke('disconnect');
}

export async function syncGmail(
  accounts: VirtualAccount[],
): Promise<{ scanned: number; ready: number; needsReview: number; candidates: GmailExpenseCandidate[] }> {
  return invoke('sync', {
    accounts: accounts.map((account) => ({
      id: account.id,
      bankKey: account.bankKey,
      institutionName: account.institutionName,
      last4: account.last4,
    })),
  });
}

export async function listGmailCandidates(): Promise<GmailExpenseCandidate[]> {
  const data = await invoke<{ candidates: GmailExpenseCandidate[] }>('review', { action: 'list' });
  return data.candidates;
}

export async function approveGmailCandidate(candidateId: string, accountId: string): Promise<void> {
  await invoke('review', { action: 'approve', candidateId, accountId });
}

export async function dismissGmailCandidate(candidateId: string): Promise<void> {
  await invoke('review', { action: 'dismiss', candidateId });
}

export async function markGmailCandidatePosted(candidateId: string): Promise<void> {
  await invoke('review', { action: 'mark_posted', candidateId });
}
