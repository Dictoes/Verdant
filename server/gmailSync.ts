import type { Pool } from '@neondatabase/serverless';
import { createHash, randomUUID } from 'node:crypto';
import { canonicalUsdCents, parseExpenseEmail } from './gmailParser.js';
import {
  decodeGmailBody,
  decryptRefreshToken,
  encryptRefreshToken,
  gmailJson,
  refreshGoogleToken,
} from './gmailOAuth.js';

const AUTO_POST_CONFIDENCE = 90;

interface AccountMatch {
  local_account_id: string;
  bank_key: string;
  institution_name: string;
  last4: string;
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

interface GmailMessage {
  id: string;
  snippet?: string;
  internalDate?: string;
  payload?: {
    headers?: Array<{ name: string; value: string }>;
    body?: { data?: string };
    parts?: GmailPart[];
  };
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

export interface GmailConnection {
  google_email: string;
  last_synced_at: string | null;
  last_sync_error: string | null;
  connected_at: string;
}

async function sha256(value: string): Promise<string> {
  return createHash('sha256').update(value).digest('hex');
}

function messageText(message: GmailMessage): string {
  const textParts: string[] = [];
  const visit = (part: GmailPart): void => {
    if (part.body?.data && (part.mimeType === 'text/plain' || part.mimeType === 'text/html')) {
      try {
        const text = decodeGmailBody(part.body.data);
        textParts.push(part.mimeType === 'text/html' ? text.replace(/<[^>]*>/g, ' ') : text);
      } catch {
        // Other MIME parts may still contain readable text.
      }
    }
    for (const child of part.parts ?? []) visit(child);
  };
  for (const part of message.payload?.parts ?? []) visit(part);
  if (message.payload?.body?.data) {
    try {
      textParts.push(decodeGmailBody(message.payload.body.data));
    } catch {
      // Other MIME parts may still contain readable text.
    }
  }
  return textParts.join('\n').slice(0, 40_000);
}

async function messageIds(
  accessToken: string,
  startHistoryId: string | null,
): Promise<{ ids: string[]; historyId: string }> {
  const ids = new Set<string>();
  let historyId = startHistoryId ?? '';
  let pageToken = '';
  if (startHistoryId) {
    try {
      for (let page = 0; page < 20; page += 1) {
        const query = new URLSearchParams({
          startHistoryId,
          historyTypes: 'messageAdded',
          maxResults: '500',
        });
        if (pageToken) query.set('pageToken', pageToken);
        const result = await gmailJson<{
          history?: Array<{ messagesAdded?: Array<{ message: { id: string } }> }>;
          nextPageToken?: string;
          historyId?: string;
        }>(accessToken, `history?${query.toString()}`);
        for (const record of result.history ?? []) {
          for (const added of record.messagesAdded ?? []) ids.add(added.message.id);
        }
        historyId = result.historyId ?? historyId;
        if (!result.nextPageToken) return { ids: [...ids], historyId };
        pageToken = result.nextPageToken;
      }
      throw new Error('Gmail history exceeded the sync page limit; retry the sync.');
    } catch (error) {
      if (!(error instanceof Error) || !error.message.includes('Gmail API 404')) throw error;
    }
  }

  const profile = await gmailJson<{ historyId: string }>(accessToken, 'profile');
  historyId = profile.historyId;
  pageToken = '';
  for (let page = 0; page < 5; page += 1) {
    const query = new URLSearchParams({
      q: 'newer_than:30d {receipt payment transaction charged subscription order renewal}',
      maxResults: '100',
    });
    if (pageToken) query.set('pageToken', pageToken);
    const result = await gmailJson<{ messages?: Array<{ id: string }>; nextPageToken?: string }>(
      accessToken,
      `messages?${query.toString()}`,
    );
    for (const message of result.messages ?? []) ids.add(message.id);
    if (!result.nextPageToken) break;
    pageToken = result.nextPageToken;
  }
  return { ids: [...ids], historyId };
}

function findAccountByDetails(
  last4: string | null,
  bankKey: string | null,
  accounts: AccountMatch[],
): AccountMatch | null {
  if (!last4) return null;
  const matches = accounts.filter((account) => {
    if (account.last4 !== last4) return false;
    return !bankKey || account.bank_key === bankKey ||
      account.institution_name.toLowerCase().includes(bankKey);
  });
  return matches.length === 1 ? matches[0] : null;
}

async function syncAccountMatches(
  pool: Pool,
  userId: string,
  accountsFromClient: unknown,
): Promise<void> {
  if (!Array.isArray(accountsFromClient)) return;
  const matches: AccountMatch[] = accountsFromClient
    .filter((account) => account && typeof account === 'object')
    .map((account) => {
      const input = account as Record<string, unknown>;
      return {
        local_account_id: String(input.id ?? '').slice(0, 100),
        bank_key: String(input.bankKey ?? '').slice(0, 40).toLowerCase(),
        institution_name: String(input.institutionName ?? '').slice(0, 120),
        last4: String(input.last4 ?? ''),
      };
    })
    .filter((account) => account.local_account_id && /^\d{4}$/.test(account.last4))
    .slice(0, 100);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM gmail_account_matches WHERE user_id = $1', [userId]);
    for (const account of matches) {
      await client.query(
        `INSERT INTO gmail_account_matches
          (user_id, local_account_id, bank_key, institution_name, last4, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT (user_id, local_account_id) DO UPDATE SET
           bank_key = EXCLUDED.bank_key,
           institution_name = EXCLUDED.institution_name,
           last4 = EXCLUDED.last4,
           updated_at = NOW()`,
        [userId, account.local_account_id, account.bank_key, account.institution_name, account.last4],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function listGmailCandidates(pool: Pool, userId: string): Promise<GmailExpenseCandidate[]> {
  const result = await pool.query<GmailExpenseCandidate>(
    `SELECT id, dedupe_fingerprint, merchant, amount_cents::float8 AS amount_cents, source_currency,
            to_char(occurred_on, 'YYYY-MM-DD') AS occurred_on, category_name,
            bank_key, last4, account_id, confidence, status
     FROM gmail_expense_candidates
     WHERE user_id = $1 AND status IN ('ready_to_post', 'pending_review', 'duplicate')
     ORDER BY occurred_on DESC
     LIMIT 100`,
    [userId],
  );
  return result.rows;
}

export async function syncGmailUser(
  pool: Pool,
  userId: string,
  accountsFromClient?: unknown,
): Promise<{ scanned: number; ready: number; needsReview: number }> {
  await syncAccountMatches(pool, userId, accountsFromClient);

  const connectionResult = await pool.query<{
    encrypted_refresh_token: string;
    token_nonce: string;
    history_id: string | null;
  }>(
    `SELECT encrypted_refresh_token, token_nonce, history_id
     FROM gmail_connections WHERE user_id = $1`,
    [userId],
  );
  const connection = connectionResult.rows[0];
  if (!connection?.encrypted_refresh_token || !connection.token_nonce) {
    throw new Error('Connect a Google account before syncing Gmail.');
  }

  const refreshToken = decryptRefreshToken(connection.encrypted_refresh_token, connection.token_nonce);
  const tokens = await refreshGoogleToken(refreshToken);
  if (tokens.refresh_token) {
    const encrypted = encryptRefreshToken(tokens.refresh_token);
    await pool.query(
      `UPDATE gmail_connections
       SET encrypted_refresh_token = $2, token_nonce = $3
       WHERE user_id = $1`,
      [userId, encrypted.encrypted, encrypted.nonce],
    );
  }

  const { ids, historyId } = await messageIds(tokens.access_token, connection.history_id);
  const accountResult = await pool.query<AccountMatch>(
    `SELECT local_account_id, bank_key, institution_name, last4
     FROM gmail_account_matches WHERE user_id = $1`,
    [userId],
  );
  const accounts = accountResult.rows;

  const unmatched = await pool.query<{
    id: string;
    last4: string;
    bank_key: string | null;
    confidence: number;
    source_currency: string;
  }>(
    `SELECT id, last4, bank_key, confidence, source_currency
     FROM gmail_expense_candidates
     WHERE user_id = $1 AND status = 'pending_review' AND account_id IS NULL
       AND last4 IS NOT NULL
     LIMIT 100`,
    [userId],
  );
  for (const candidate of unmatched.rows) {
    const account = findAccountByDetails(candidate.last4, candidate.bank_key, accounts);
    if (!account) continue;
    const autoPost = candidate.confidence >= AUTO_POST_CONFIDENCE &&
      candidate.source_currency !== 'UNKNOWN';
    await pool.query(
      `UPDATE gmail_expense_candidates
       SET account_id = $3, status = $4, updated_at = NOW()
       WHERE id = $1 AND user_id = $2`,
      [candidate.id, userId, account.local_account_id, autoPost ? 'ready_to_post' : 'pending_review'],
    );
  }

  for (const gmailMessageId of ids) {
    await pool.query(
      `INSERT INTO gmail_message_queue (user_id, gmail_message_id)
       VALUES ($1, $2) ON CONFLICT (user_id, gmail_message_id) DO NOTHING`,
      [userId, gmailMessageId],
    );
  }
  await pool.query(
    `UPDATE gmail_connections SET history_id = $2, updated_at = NOW()
     WHERE user_id = $1`,
    [userId, historyId],
  );

  const queue = await pool.query<{ gmail_message_id: string }>(
    `SELECT gmail_message_id FROM gmail_message_queue
     WHERE user_id = $1 ORDER BY queued_at ASC LIMIT 100`,
    [userId],
  );
  let scanned = 0;
  for (const { gmail_message_id: messageId } of queue.rows) {
    const existing = await pool.query(
      `SELECT 1 FROM gmail_expense_candidates
       WHERE user_id = $1 AND gmail_message_id = $2`,
      [userId, messageId],
    );
    if (existing.rowCount) {
      await pool.query(
        'DELETE FROM gmail_message_queue WHERE user_id = $1 AND gmail_message_id = $2',
        [userId, messageId],
      );
      continue;
    }

    let message: GmailMessage;
    try {
      message = await gmailJson<GmailMessage>(
        tokens.access_token,
        `messages/${encodeURIComponent(messageId)}?format=full`,
      );
    } catch (error) {
      if (!(error instanceof Error) || !error.message.includes('Gmail API 404')) throw error;
      await pool.query(
        'DELETE FROM gmail_message_queue WHERE user_id = $1 AND gmail_message_id = $2',
        [userId, messageId],
      );
      continue;
    }

    scanned += 1;
    const headers = Object.fromEntries(
      (message.payload?.headers ?? []).map((header) => [header.name.toLowerCase(), header.value]),
    );
    const parsed = parseExpenseEmail({
      subject: headers.subject ?? '',
      from: headers.from ?? '',
      snippet: message.snippet ?? '',
      bodyText: messageText(message),
      internalDate: message.internalDate ?? '',
    });
    if (!parsed) {
      await pool.query(
        'DELETE FROM gmail_message_queue WHERE user_id = $1 AND gmail_message_id = $2',
        [userId, messageId],
      );
      continue;
    }

    const account = findAccountByDetails(parsed.last4, parsed.bankKey, accounts);
    const currency = parsed.currency ?? 'UNKNOWN';
    const amountCents = canonicalUsdCents(parsed.amountCents, parsed.currency ?? 'USD');
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      await pool.query(
        'DELETE FROM gmail_message_queue WHERE user_id = $1 AND gmail_message_id = $2',
        [userId, messageId],
      );
      continue;
    }
    const fingerprint = await sha256([
      parsed.merchant.toLowerCase().replace(/[^a-z0-9]/g, ''),
      amountCents,
      parsed.occurredOn,
      account?.local_account_id ?? 'unmatched',
    ].join('|'));
    const matching = await pool.query(
      `SELECT 1 FROM gmail_expense_candidates
       WHERE user_id = $1 AND dedupe_fingerprint = $2
         AND status IN ('pending_review', 'ready_to_post', 'posted', 'duplicate')
       LIMIT 1`,
      [userId, fingerprint],
    );
    const ready = parsed.confidence >= AUTO_POST_CONFIDENCE &&
      Boolean(account) && Boolean(parsed.currency);
    await pool.query(
      `INSERT INTO gmail_expense_candidates
        (id, user_id, gmail_message_id, dedupe_fingerprint, merchant, amount_cents,
         source_currency, occurred_on, category_name, bank_key, last4, account_id,
         confidence, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       ON CONFLICT (user_id, gmail_message_id) DO NOTHING`,
      [
        randomUUID(),
        userId,
        message.id,
        fingerprint,
        parsed.merchant,
        amountCents,
        currency,
        parsed.occurredOn,
        parsed.categoryName,
        parsed.bankKey,
        parsed.last4,
        account?.local_account_id ?? null,
        parsed.confidence,
        matching.rowCount ? 'duplicate' : ready ? 'ready_to_post' : 'pending_review',
      ],
    );
    await pool.query(
      'DELETE FROM gmail_message_queue WHERE user_id = $1 AND gmail_message_id = $2',
      [userId, messageId],
    );
  }

  await pool.query(
    `UPDATE gmail_connections
     SET last_synced_at = NOW(), last_sync_error = NULL, updated_at = NOW()
     WHERE user_id = $1`,
    [userId],
  );
  const counts = await pool.query<{ status: string; count: string }>(
    `SELECT status, COUNT(*)::text AS count
     FROM gmail_expense_candidates
     WHERE user_id = $1 AND status IN ('ready_to_post', 'pending_review')
     GROUP BY status`,
    [userId],
  );
  const countByStatus = new Map(counts.rows.map((row) => [row.status, Number(row.count)]));
  return {
    scanned,
    ready: countByStatus.get('ready_to_post') ?? 0,
    needsReview: countByStatus.get('pending_review') ?? 0,
  };
}
