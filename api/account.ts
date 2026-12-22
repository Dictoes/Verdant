import { fromNodeHeaders } from 'better-auth/node';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { getAuth } from '../server/auth.js';
import { getDatabasePool } from '../server/db/index.js';
import { decryptRefreshToken, revokeGoogleToken } from '../server/gmailOAuth.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'DELETE') {
    res.setHeader('Allow', 'DELETE');
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const session = await getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) {
      res.statusCode = 401;
      res.end(JSON.stringify({ error: 'Sign in to delete your account.' }));
      return;
    }

    const pool = getDatabasePool();
    const connection = await pool.query<{
      encrypted_refresh_token: string;
      token_nonce: string;
    }>(
      `SELECT encrypted_refresh_token, token_nonce
       FROM gmail_connections WHERE user_id = $1`,
      [session.user.id],
    );
    let warning: string | undefined;
    const gmail = connection.rows[0];
    if (gmail?.encrypted_refresh_token && gmail.token_nonce) {
      try {
        const revoked = await revokeGoogleToken(
          decryptRefreshToken(gmail.encrypted_refresh_token, gmail.token_nonce),
        );
        if (!revoked) warning = 'Google access could not be revoked; remove Verdant in your Google Account security settings.';
      } catch {
        warning = 'Google access could not be revoked; remove Verdant in your Google Account security settings.';
      }
    }

    await pool.query('DELETE FROM "user" WHERE id = $1', [session.user.id]);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 200;
    res.end(JSON.stringify({ deleted: true, warning }));
  } catch (error) {
    console.error('Account deletion failed', error);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 500;
    res.end(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unable to delete your account.',
    }));
  }
}
