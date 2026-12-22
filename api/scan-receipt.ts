import type { IncomingMessage, ServerResponse } from 'node:http';
import { fromNodeHeaders } from 'better-auth/node';
import { getAuth } from '../server/auth.js';
import {
  DAILY_COACH_QUOTA,
  checkCoachRateLimit,
} from '../server/coachRateLimit.js';
import {
  scanReceiptImage,
  validateReceiptScanPayload,
} from '../server/receiptScanner.js';

const MAX_SCAN_BYTES = 7 * 1024 * 1024;

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(data));
}

async function readScanBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.byteLength;
    if (total > MAX_SCAN_BYTES) {
      throw new Error('Image payload is too large.');
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  return text ? JSON.parse(text) : {};
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  let userId = '';
  try {
    const session = await getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) {
      sendJson(res, 401, { error: 'Sign in to scan receipts.' });
      return;
    }
    userId = session.user.id;
  } catch (error) {
    console.error('[verdant scan-receipt] Auth failed:', error);
    sendJson(res, 500, { error: 'Unable to verify your session.' });
    return;
  }

  const rate = checkCoachRateLimit(userId, 10, 60_000, DAILY_COACH_QUOTA);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    sendJson(res, 429, {
      error:
        rate.reason === 'daily'
          ? 'Daily AI quota reached. Resets at midnight UTC.'
          : 'Please wait a moment before scanning another receipt.',
      reason: rate.reason,
      retryAfterSec: rate.retryAfterSec,
      quota: rate.quota,
    });
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    sendJson(res, 503, { error: 'GEMINI_API_KEY is not configured.' });
    return;
  }

  let rawBody: unknown;
  try {
    rawBody = await readScanBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid or oversized receipt image payload.' });
    return;
  }

  const payload = validateReceiptScanPayload(rawBody);
  if (!payload) {
    sendJson(res, 400, { error: 'Please upload a valid JPG, PNG, or WebP image (under 5 MB).' });
    return;
  }

  try {
    const result = await scanReceiptImage(apiKey, payload);
    sendJson(res, 200, {
      receipt: result.receipt,
      modelUsed: result.modelUsed,
      quota: rate.quota,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not read receipt.';
    console.warn('[verdant scan-receipt] Failed:', message);
    sendJson(res, 502, {
      error: 'Could not read a transaction total from that image. Try a clearer crop.',
      quota: rate.quota,
    });
  }
}
