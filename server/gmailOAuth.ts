import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from 'node:crypto';

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

function encryptionKey(): Buffer {
  const key = Buffer.from(requiredEnv('GMAIL_TOKEN_ENCRYPTION_KEY'), 'base64');
  if (key.byteLength !== 32) {
    throw new Error('GMAIL_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  }
  return key;
}

export function hashOAuthState(state: string): string {
  return createHash('sha256').update(state).digest('hex');
}

export function createOAuthState(): string {
  return randomUUID();
}

export function encryptRefreshToken(token: string): { encrypted: string; nonce: string } {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), nonce);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    encrypted: Buffer.concat([encrypted, tag]).toString('base64'),
    nonce: nonce.toString('base64'),
  };
}

export function decryptRefreshToken(encrypted: string, nonce: string): string {
  const payload = Buffer.from(encrypted, 'base64');
  if (payload.byteLength <= 16) throw new Error('The saved Google token is invalid.');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey(),
    Buffer.from(nonce, 'base64'),
  );
  decipher.setAuthTag(payload.subarray(payload.byteLength - 16));
  return Buffer.concat([
    decipher.update(payload.subarray(0, payload.byteLength - 16)),
    decipher.final(),
  ]).toString('utf8');
}

export async function exchangeGoogleCode(
  code: string,
  redirectUri: string,
): Promise<{ access_token: string; refresh_token?: string }> {
  return requestGoogleToken({ code, grant_type: 'authorization_code', redirect_uri: redirectUri });
}

export async function refreshGoogleToken(
  refreshToken: string,
): Promise<{ access_token: string; refresh_token?: string }> {
  return requestGoogleToken({ refresh_token: refreshToken, grant_type: 'refresh_token' });
}

export async function revokeGoogleToken(refreshToken: string): Promise<boolean> {
  const response = await fetch('https://oauth2.googleapis.com/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: refreshToken }),
  });
  return response.ok;
}

async function requestGoogleToken(
  fields: Record<string, string>,
): Promise<{ access_token: string; refresh_token?: string }> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      ...fields,
      client_id: requiredEnv('GOOGLE_CLIENT_ID'),
      client_secret: requiredEnv('GOOGLE_CLIENT_SECRET'),
    }),
  });
  const result = await response.json() as {
    access_token?: string;
    refresh_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!response.ok || !result.access_token) {
    throw new Error(result.error_description ?? result.error ?? 'Google token request failed.');
  }
  return { access_token: result.access_token, refresh_token: result.refresh_token };
}

export async function gmailJson<T>(accessToken: string, path: string): Promise<T> {
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Gmail API ${response.status}: ${text.slice(0, 240)}`);
  }
  return await response.json() as T;
}

export function decodeGmailBody(data: string): string {
  const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
  const binary = Buffer.from(normalized, 'base64');
  return new TextDecoder().decode(binary);
}

export function gmailRedirectUri(): string {
  const configured = process.env.GMAIL_OAUTH_REDIRECT_URL?.trim();
  if (configured) return configured;
  const appUrl = process.env.BETTER_AUTH_URL?.trim()
    ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:5173');
  return `${appUrl.replace(/\/+$/, '')}/api/gmail/callback`;
}

export function appOrigin(): string {
  const configured = process.env.APP_ORIGIN?.trim() ?? process.env.BETTER_AUTH_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : 'http://localhost:5173';
}
