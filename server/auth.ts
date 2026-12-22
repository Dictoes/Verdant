import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { authSchema } from './db/schema.js';
import { getDatabase } from './db/index.js';
import { sendAccountEmail } from './email.js';

function getBaseUrl(): string {
  const configured = process.env.BETTER_AUTH_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:5173';
}

function buildAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('BETTER_AUTH_SECRET must be configured with at least 32 characters.');
  }

  const baseURL = getBaseUrl();
  const trustedOrigins = new Set([baseURL]);
  const appOrigin = process.env.APP_ORIGIN?.trim();
  if (appOrigin) trustedOrigins.add(appOrigin.replace(/\/+$/, ''));

  return betterAuth({
    appName: 'Verdant Finance',
    baseURL,
    basePath: '/api/auth',
    secret,
    trustedOrigins: [...trustedOrigins],
    database: drizzleAdapter(getDatabase(), {
      provider: 'pg',
      schema: authSchema,
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      sendResetPassword: async ({ user, url }) => {
        await sendAccountEmail({
          to: user.email,
          name: user.name,
          subject: 'Reset your Verdant password',
          actionUrl: url,
          actionLabel: 'Reset password',
          purpose: 'Use this secure link to reset your Verdant password.',
        });
      },
    },
    user: {
      additionalFields: {
        legalAcceptedAt: { type: 'string', required: true, input: true },
        legalVersion: { type: 'string', required: true, input: true },
      },
    },
  });
}

let authInstance: ReturnType<typeof buildAuth> | null = null;

export function getAuth() {
  if (authInstance) return authInstance;
  authInstance = buildAuth();
  return authInstance;
}
