import type { IncomingMessage, ServerResponse } from 'node:http';
import { getDatabasePool } from '../../server/db/index.js';
import { syncGmailUser } from '../../server/gmailSync.js';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    sendJson(res, 401, { error: 'Unauthorized scheduler request.' });
    return;
  }

  try {
    const pool = getDatabasePool();
    const connections = await pool.query<{ user_id: string }>(
      `SELECT user_id FROM gmail_connections
       WHERE encrypted_refresh_token <> ''`,
    );
    let synced = 0;
    let failed = 0;
    for (const { user_id: userId } of connections.rows) {
      try {
        await syncGmailUser(pool, userId);
        synced += 1;
      } catch (error) {
        failed += 1;
        await pool.query(
          `UPDATE gmail_connections
           SET last_sync_error = $2, updated_at = NOW()
           WHERE user_id = $1`,
          [userId, error instanceof Error ? error.message.slice(0, 240) : 'Sync failed'],
        );
        console.error('Scheduled Gmail sync failed for a user', error);
      }
    }
    sendJson(res, 200, { synced, failed });
  } catch (error) {
    console.error('Scheduled Gmail sync failed', error);
    sendJson(res, 500, {
      error: error instanceof Error ? error.message : 'Scheduled Gmail sync failed.',
    });
  }
}
