import { fromNodeHeaders } from 'better-auth/node';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { getAuth } from '../../server/auth.js';
import { decryptRefreshToken, createOAuthState, hashOAuthState, gmailRedirectUri, revokeGoogleToken } from '../../server/gmailOAuth.js';
import { getDatabasePool } from '../../server/db/index.js';
import { listGmailCandidates, syncGmailUser } from '../../server/gmailSync.js';

type RequestWithBody = IncomingMessage & { body?: unknown };

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req: RequestWithBody): Promise<Record<string, unknown>> {
  if (req.body !== undefined) {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new Error('Invalid request body.');
    }
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += bytes.byteLength;
    if (total > 1024 * 1024) throw new Error('Request body is too large.');
    chunks.push(bytes);
  }
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid request body.');
  }
  return parsed as Record<string, unknown>;
}

export default async function handler(
  req: RequestWithBody,
  res: ServerResponse,
): Promise<void> {
  const action = (req.url ?? '').split('?')[0].split('/').pop();
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const session = await getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) {
      sendJson(res, 401, { error: 'Sign in to manage Gmail sync.' });
      return;
    }
    const userId = session.user.id;
    const body = await readBody(req);
    const pool = getDatabasePool();

    if (action === 'status') {
      const result = await pool.query<{
        google_email: string;
        last_synced_at: string | null;
        last_sync_error: string | null;
        connected_at: string;
      }>(
        `SELECT google_email, last_synced_at, last_sync_error, connected_at
         FROM gmail_connections WHERE user_id = $1`,
        [userId],
      );
      const connection = result.rows[0] ?? null;
      sendJson(res, 200, { connected: Boolean(connection?.google_email), connection });
      return;
    }

    if (action === 'connect') {
      const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
      if (!clientId) throw new Error('GOOGLE_CLIENT_ID is not configured.');
      const state = createOAuthState();
      await pool.query(
        `INSERT INTO gmail_connections (user_id, oauth_state_hash, oauth_state_expires_at, updated_at)
         VALUES ($1, $2, NOW() + INTERVAL '10 minutes', NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           oauth_state_hash = EXCLUDED.oauth_state_hash,
           oauth_state_expires_at = EXCLUDED.oauth_state_expires_at,
           updated_at = NOW()`,
        [userId, hashOAuthState(state)],
      );
      const authorizationUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authorizationUrl.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: gmailRedirectUri(),
        response_type: 'code',
        scope: 'openid email https://www.googleapis.com/auth/gmail.readonly',
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'true',
        state,
      }).toString();
      sendJson(res, 200, { authorizationUrl: authorizationUrl.toString() });
      return;
    }

    if (action === 'disconnect') {
      const result = await pool.query<{ encrypted_refresh_token: string; token_nonce: string }>(
        `SELECT encrypted_refresh_token, token_nonce
         FROM gmail_connections WHERE user_id = $1`,
        [userId],
      );
      let revokeFailed = false;
      const connection = result.rows[0];
      if (connection?.encrypted_refresh_token && connection.token_nonce) {
        try {
          revokeFailed = !(await revokeGoogleToken(
            decryptRefreshToken(connection.encrypted_refresh_token, connection.token_nonce),
          ));
        } catch {
          revokeFailed = true;
        }
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('DELETE FROM gmail_connections WHERE user_id = $1', [userId]);
        await client.query('DELETE FROM gmail_account_matches WHERE user_id = $1', [userId]);
        await client.query('DELETE FROM gmail_expense_candidates WHERE user_id = $1', [userId]);
        await client.query('DELETE FROM gmail_message_queue WHERE user_id = $1', [userId]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      sendJson(res, 200, {
        disconnected: true,
        warning: revokeFailed
          ? 'The local connection was removed, but Google token revocation could not be confirmed.'
          : null,
      });
      return;
    }

    if (action === 'sync') {
      try {
        const summary = await syncGmailUser(pool, userId, body.accounts);
        sendJson(res, 200, {
          ...summary,
          candidates: await listGmailCandidates(pool, userId),
        });
      } catch (error) {
        await pool.query(
          `UPDATE gmail_connections
           SET last_sync_error = $2, updated_at = NOW()
           WHERE user_id = $1`,
          [userId, error instanceof Error ? error.message.slice(0, 240) : 'Sync failed'],
        );
        throw error;
      }
      return;
    }

    if (action === 'review') {
      const operation = String(body.action ?? '');
      if (operation === 'list') {
        sendJson(res, 200, { candidates: await listGmailCandidates(pool, userId) });
        return;
      }

      const candidateId = String(body.candidateId ?? '');
      if (!candidateId) {
        sendJson(res, 400, { error: 'Candidate ID is required.' });
        return;
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const candidateResult = await client.query<{
          id: string;
          dedupe_fingerprint: string;
          account_id: string | null;
          status: string;
        }>(
          `SELECT id, dedupe_fingerprint, account_id, status
           FROM gmail_expense_candidates
           WHERE id = $1 AND user_id = $2 FOR UPDATE`,
          [candidateId, userId],
        );
        const candidate = candidateResult.rows[0];
        if (!candidate) {
          await client.query('ROLLBACK');
          sendJson(res, 404, { error: 'Candidate not found.' });
          return;
        }

        if (operation === 'approve') {
          const accountId = String(body.accountId ?? '');
          if (!accountId) {
            await client.query('ROLLBACK');
            sendJson(res, 400, { error: 'Choose a Verdant account.' });
            return;
          }
          const account = await client.query(
            `SELECT 1 FROM gmail_account_matches
             WHERE user_id = $1 AND local_account_id = $2`,
            [userId, accountId],
          );
          if (!account.rowCount) {
            await client.query('ROLLBACK');
            sendJson(res, 400, { error: 'That account is not available for Gmail matching.' });
            return;
          }
          const updated = await client.query(
            `UPDATE gmail_expense_candidates
             SET account_id = $3, status = 'ready_to_post', updated_at = NOW()
             WHERE id = $1 AND user_id = $2
               AND status IN ('pending_review', 'ready_to_post', 'duplicate')
             RETURNING id`,
            [candidateId, userId, accountId],
          );
          if (!updated.rowCount) {
            await client.query('ROLLBACK');
            sendJson(res, 409, { error: 'This candidate is no longer available to approve.' });
            return;
          }
          await client.query('COMMIT');
          sendJson(res, 200, { approved: true, dedupeFingerprint: candidate.dedupe_fingerprint });
          return;
        }

        if (operation === 'dismiss') {
          const updated = await client.query(
            `UPDATE gmail_expense_candidates
             SET status = 'dismissed', updated_at = NOW()
             WHERE id = $1 AND user_id = $2
               AND status IN ('pending_review', 'ready_to_post', 'duplicate')
             RETURNING id`,
            [candidateId, userId],
          );
          if (!updated.rowCount) {
            await client.query('ROLLBACK');
            sendJson(res, 409, { error: 'This candidate is no longer available to dismiss.' });
            return;
          }
          await client.query('COMMIT');
          sendJson(res, 200, { dismissed: true });
          return;
        }

        if (operation === 'mark_posted') {
          await client.query(
            'SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))',
            [userId, candidate.dedupe_fingerprint],
          );
          if (candidate.status === 'posted') {
            await client.query('COMMIT');
            sendJson(res, 200, { posted: true });
            return;
          }
          if (!['ready_to_post', 'pending_review'].includes(candidate.status) || !candidate.account_id) {
            await client.query('ROLLBACK');
            sendJson(res, 409, { error: 'Candidate is not ready to post.' });
            return;
          }
          const prior = await client.query(
            `SELECT 1 FROM gmail_expense_candidates
             WHERE user_id = $1 AND dedupe_fingerprint = $2
               AND status = 'posted' AND id <> $3
             LIMIT 1`,
            [userId, candidate.dedupe_fingerprint, candidateId],
          );
          if (prior.rowCount) {
            await client.query(
              `UPDATE gmail_expense_candidates SET status = 'duplicate', updated_at = NOW()
               WHERE id = $1 AND user_id = $2`,
              [candidateId, userId],
            );
            await client.query('COMMIT');
            sendJson(res, 200, { posted: false });
            return;
          }
          await client.query(
            `UPDATE gmail_expense_candidates SET status = 'posted', updated_at = NOW()
             WHERE id = $1 AND user_id = $2`,
            [candidateId, userId],
          );
          await client.query('COMMIT');
          sendJson(res, 200, { posted: true });
          return;
        }

        await client.query('ROLLBACK');
        sendJson(res, 400, { error: 'Unsupported review action.' });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      return;
    }

    sendJson(res, 404, { error: 'Unknown Gmail action.' });
  } catch (error) {
    console.error('Gmail API request failed', error);
    sendJson(res, 500, {
      error: error instanceof Error ? error.message : 'Gmail request failed.',
    });
  }
}
