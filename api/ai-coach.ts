import type { IncomingMessage, ServerResponse } from 'node:http';
import { fromNodeHeaders } from 'better-auth/node';
import { getAuth } from '../server/auth.js';
import {
  DAILY_COACH_QUOTA,
  GEMINI_MODEL,
  callGeminiCoach,
  checkCoachRateLimit,
  getCoachQuotaStatus,
  readJsonBody,
  validateCoachPayload,
} from '../server/geminiCoach.js';

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(data));
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
): Promise<void> {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();

  if (req.method === 'GET') {
    let userKey = 'anonymous';
    try {
      const session = await getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) });
      if (session?.user?.id) userKey = session.user.id;
    } catch {
      // Fall back to read-only anonymous quota preview
    }
    sendJson(res, 200, {
      configured: Boolean(apiKey),
      model: GEMINI_MODEL,
      quota: getCoachQuotaStatus(userKey, DAILY_COACH_QUOTA),
    });
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  let userId = '';
  try {
    const session = await getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) {
      sendJson(res, 401, { error: 'Sign in to use the AI coach.' });
      return;
    }
    userId = session.user.id;
  } catch (error) {
    console.error('AI coach authentication failed', error);
    sendJson(res, 500, { error: 'Unable to verify the AI coach session.' });
    return;
  }

  const rate = checkCoachRateLimit(userId, 10, 60_000, DAILY_COACH_QUOTA);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    sendJson(res, 429, {
      error:
        rate.reason === 'daily'
          ? 'Daily AI Coach quota reached.'
          : 'Too many AI Coach requests. Please wait a moment.',
      quotaReached: true,
      reason: rate.reason,
      retryAfterSec: rate.retryAfterSec,
      quota: rate.quota,
    });
    return;
  }

  if (!apiKey) {
    sendJson(res, 503, { error: 'GEMINI_API_KEY is not configured' });
    return;
  }

  let rawBody: unknown;
  try {
    if (req.body !== undefined && req.body !== null) {
      rawBody = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    } else {
      rawBody = await readJsonBody(req);
    }
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body' });
    return;
  }

  const payload = validateCoachPayload(rawBody);
  if (!payload) {
    sendJson(res, 400, { error: 'A non-empty prompt is required' });
    return;
  }

  try {
    const result = await callGeminiCoach(apiKey, payload);
    sendJson(res, 200, {
      reply: result.text,
      modelUsed: result.modelUsed,
      quota: rate.quota,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.warn('[verdant ai-coach] Gemini request failed:', message);
    sendJson(res, 502, { error: 'Gemini request failed', quota: rate.quota });
  }
}
