import type { ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import {
  DAILY_COACH_QUOTA,
  GEMINI_MODEL,
  callGeminiCoach,
  checkCoachRateLimit,
  getCoachQuotaStatus,
  readJsonBody,
  validateCoachPayload,
} from './server/geminiCoach.ts';

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function getGeminiApiKey(mode: string): string {
  const env = loadEnv(mode, process.cwd(), '');
  return (env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
}

function verdantAiCoachPlugin(mode: string): Plugin {
  return {
    name: 'verdant-ai-coach-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];

        try {
          if (pathname === '/api/auth' || pathname.startsWith('/api/auth/')) {
            const { default: handler } = await import('./api/auth/[...all].ts');
            await handler(req, res);
            return;
          }
          if (pathname === '/api/finance/state') {
            const { default: handler } = await import('./api/finance/state.ts');
            await handler(req, res);
            return;
          }
          if (pathname === '/api/account') {
            const { default: handler } = await import('./api/account.ts');
            await handler(req, res);
            return;
          }
          if (pathname === '/api/scan-receipt') {
            const { default: handler } = await import('./api/scan-receipt.ts');
            await handler(req, res);
            return;
          }
          if (pathname === '/api/gmail/callback') {
            const { default: handler } = await import('./api/gmail/callback.ts');
            await handler(req, res);
            return;
          }
          if (pathname === '/api/cron/gmail-sync') {
            const { default: handler } = await import('./api/cron/gmail-sync.ts');
            await handler(req, res);
            return;
          }
          if (pathname.startsWith('/api/gmail/')) {
            const { default: handler } = await import('./api/gmail/[action].ts');
            await handler(req, res);
            return;
          }
        } catch (error) {
          console.error('[verdant api] Request failed:', error);
          sendJson(res, 500, { error: 'The local API request failed.' });
          return;
        }

        if (
          (pathname === '/api/ai-coach/status' || pathname === '/api/ai-coach') &&
          req.method === 'GET'
        ) {
          let userKey = 'local-dev';
          try {
            const [{ fromNodeHeaders }, { getAuth }] = await Promise.all([
              import('better-auth/node'),
              import('./server/auth.ts'),
            ]);
            const session = await getAuth().api.getSession({
              headers: fromNodeHeaders(req.headers),
            });
            if (session?.user?.id) userKey = session.user.id;
          } catch {
            // Fall back to local-dev bucket when auth session is unavailable
          }
          const apiKey = getGeminiApiKey(mode);
          sendJson(res, 200, {
            configured: Boolean(apiKey),
            model: GEMINI_MODEL,
            quota: getCoachQuotaStatus(userKey, DAILY_COACH_QUOTA),
          });
          return;
        }

        if (pathname === '/api/ai-coach' && req.method === 'POST') {
          let userId = 'local-dev';
          try {
            const [{ fromNodeHeaders }, { getAuth }] = await Promise.all([
              import('better-auth/node'),
              import('./server/auth.ts'),
            ]);
            const session = await getAuth().api.getSession({
              headers: fromNodeHeaders(req.headers),
            });
            if (!session) {
              sendJson(res, 401, { error: 'Sign in to use the AI coach.' });
              return;
            }
            userId = session.user.id;
          } catch (error) {
            console.error('[verdant ai-coach] Session check failed:', error);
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

          const apiKey = getGeminiApiKey(mode);
          if (!apiKey) {
            sendJson(res, 503, { error: 'GEMINI_API_KEY is not configured in .env.local' });
            return;
          }

          let rawBody: unknown;
          try {
            rawBody = await readJsonBody(req);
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
          return;
        }

        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }

  return {
    plugins: [react(), verdantAiCoachPlugin(mode)],
  };
});
