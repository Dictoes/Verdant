import { fromNodeHeaders } from 'better-auth/node';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { getAuth } from '../../server/auth.js';
import { getDatabasePool } from '../../server/db/index.js';

const STATE_COLLECTIONS = [
  'categories',
  'accounts',
  'bills',
  'expectedIncome',
  'installments',
  'receivables',
  'transactions',
  'budgets',
  'goals',
  'debts',
  'insights',
  'actionPlans',
  'messages',
  'dismissedAlertIds',
] as const;
const MAX_STATE_BYTES = 2 * 1024 * 1024;

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined) return req.body;
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += bytes.byteLength;
    if (total > MAX_STATE_BYTES) throw new Error('Finance state is too large to save.');
    chunks.push(bytes);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function normalizeState(input: unknown, user: { id: string; email: string; name: string }): Record<string, unknown> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const state = input as Record<string, unknown>;
  if (!state.profile || typeof state.profile !== 'object' || Array.isArray(state.profile)) return null;
  if (!STATE_COLLECTIONS.every((key) => Array.isArray(state[key]))) return null;
  const normalized = {
    ...state,
    profile: {
      ...(state.profile as Record<string, unknown>),
      id: user.id,
      email: user.email,
      displayName: user.name,
    },
  };
  if (Buffer.byteLength(JSON.stringify(normalized), 'utf8') > MAX_STATE_BYTES) return null;
  return normalized;
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'PUT') {
    res.setHeader('Allow', 'GET, PUT');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const session = await getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) {
      sendJson(res, 401, { error: 'Sign in to access your finance data.' });
      return;
    }

    const user = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    };
    const pool = getDatabasePool();

    if (req.method === 'GET') {
      const result = await pool.query(
        'SELECT state FROM verdant_user_state WHERE user_id = $1',
        [user.id],
      );
      sendJson(res, 200, { state: result.rows[0]?.state ?? null });
      return;
    }

    const body = await readBody(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      sendJson(res, 400, { error: 'A valid finance state is required.' });
      return;
    }
    const input = body as { state?: unknown; importLegacy?: unknown };
    const state = normalizeState(input.state, user);
    if (!state) {
      sendJson(res, 400, { error: 'Finance state is invalid or exceeds the 2 MB limit.' });
      return;
    }

    const serialized = JSON.stringify(state);
    if (input.importLegacy === true) {
      const result = await pool.query(
        `INSERT INTO verdant_user_state (user_id, state)
         VALUES ($1, $2::jsonb)
         ON CONFLICT (user_id) DO NOTHING
         RETURNING state`,
        [user.id, serialized],
      );
      if (result.rowCount === 0) {
        sendJson(res, 409, { error: 'Finance data already exists for this account.' });
        return;
      }
      sendJson(res, 201, { state: result.rows[0].state, imported: true });
      return;
    }

    const result = await pool.query(
      `INSERT INTO verdant_user_state (user_id, state, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (user_id)
       DO UPDATE SET state = EXCLUDED.state, updated_at = NOW()
       RETURNING state`,
      [user.id, serialized],
    );
    sendJson(res, 200, { state: result.rows[0].state, imported: false });
  } catch (error) {
    console.error('Finance state API failed', error);
    sendJson(res, 500, {
      error: error instanceof Error ? error.message : 'Unable to access finance data.',
    });
  }
}
