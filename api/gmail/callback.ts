import type { IncomingMessage, ServerResponse } from 'node:http';
import { getDatabasePool } from '../../server/db/index.js';
import {
  appOrigin,
  decryptRefreshToken,
  encryptRefreshToken,
  exchangeGoogleCode,
  gmailRedirectUri,
  hashOAuthState,
} from '../../server/gmailOAuth.js';

function redirect(res: ServerResponse, status: 'connected' | 'error', message?: string): void {
  const target = new URL('/', appOrigin());
  target.searchParams.set('gmail', status);
  if (message) target.searchParams.set('message', message.slice(0, 180));
  res.statusCode = 303;
  res.setHeader('Location', target.toString());
  res.end();
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end('Method not allowed');
    return;
  }
  const requestUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  if (requestUrl.searchParams.has('error')) {
    redirect(res, 'error', 'Google access was not granted.');
    return;
  }
  const code = requestUrl.searchParams.get('code');
  const state = requestUrl.searchParams.get('state');
  if (!code || !state) {
    redirect(res, 'error', 'The Google authorization response was incomplete.');
    return;
  }

  try {
    const pool = getDatabasePool();
    const claim = await pool.query<{
      user_id: string;
      encrypted_refresh_token: string;
      token_nonce: string;
    }>(
      `UPDATE gmail_connections
       SET oauth_state_hash = NULL, oauth_state_expires_at = NULL, updated_at = NOW()
       WHERE oauth_state_hash = $1 AND oauth_state_expires_at > NOW()
       RETURNING user_id, encrypted_refresh_token, token_nonce`,
      [hashOAuthState(state)],
    );
    const connection = claim.rows[0];
    if (!connection) {
      redirect(res, 'error', 'The Google authorization expired or was already used. Please reconnect.');
      return;
    }

    const tokens = await exchangeGoogleCode(code, gmailRedirectUri());
    const refreshToken = tokens.refresh_token ??
      (connection.encrypted_refresh_token && connection.token_nonce
        ? decryptRefreshToken(connection.encrypted_refresh_token, connection.token_nonce)
        : '');
    if (!refreshToken) {
      throw new Error('Google did not provide offline access; reconnect and grant access.');
    }

    const userInfoResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!userInfoResponse.ok) throw new Error('Unable to verify the connected Google account.');
    const userInfo = await userInfoResponse.json() as { email?: string };
    if (!userInfo.email) throw new Error('Google did not return an account email address.');

    const encryptedToken = encryptRefreshToken(refreshToken);
    const update = await pool.query(
      `UPDATE gmail_connections
       SET google_email = $2, encrypted_refresh_token = $3, token_nonce = $4,
           last_sync_error = NULL, connected_at = NOW(), updated_at = NOW()
       WHERE user_id = $1`,
      [connection.user_id, userInfo.email, encryptedToken.encrypted, encryptedToken.nonce],
    );
    if (!update.rowCount) throw new Error('The Verdant account was deleted before Gmail connected.');
    redirect(res, 'connected');
  } catch (error) {
    console.error('Gmail OAuth callback failed', error);
    redirect(res, 'error', error instanceof Error ? error.message : 'Gmail connection failed.');
  }
}
