import { authClient } from '../lib/authClient';
import { isNeonAuthEnabled } from '../lib/backend';
import { clearUserState } from './financeService';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  provider: 'neon' | 'local';
  legalAcceptedAt?: string;
  legalVersion?: string;
  createdAt?: string;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too weak' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: {
    minLength: boolean;
    hasLetter: boolean;
    hasNumber: boolean;
    hasUpperOrSymbol: boolean;
  };
}

interface LocalAuthRecord {
  id: string;
  email: string;
  displayName: string;
  passwordSalt: string;
  passwordHash: string;
  legalAcceptedAt?: string;
  legalVersion?: string;
  createdAt: string;
}

interface LocalSessionRecord {
  userId: string;
  issuedAt: string;
}

const USERS_KEY = 'verdant_auth_users_v1';
const SESSION_KEY = 'verdant_auth_session_v1';
const AUTH_CHANGE_EVENT = 'verdant-auth-change';

function notifyAuthChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    minLength: password.length >= 8,
    hasLetter: /[a-zA-Z]/.test(password),
    hasNumber: /\d/.test(password),
    hasUpperOrSymbol: /[A-Z]/.test(password) || /[^a-zA-Z0-9]/.test(password),
  };

  let rawScore = 0;
  if (checks.minLength) rawScore += 1;
  if (checks.hasLetter && checks.hasNumber) rawScore += 1;
  if (checks.hasUpperOrSymbol) rawScore += 1;
  if (password.length >= 12) rawScore += 1;

  const score = Math.min(4, Math.max(0, rawScore)) as 0 | 1 | 2 | 3 | 4;
  const labels: PasswordStrength['label'][] = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
  return { score, label: labels[score], checks };
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const pairs = hex.match(/.{1,2}/g) ?? [];
  return new Uint8Array(pairs.map((p) => Number.parseInt(p, 16)));
}

function generateSaltHex(length = 16): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(length);
    globalThis.crypto.getRandomValues(arr);
    return bytesToHex(arr);
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0');
  }
  return out;
}

function generateUserId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `usr_${Date.now()}_${generateSaltHex(6)}`;
}

function fallbackHash(password: string, saltHex: string): string {
  // Deterministic salted fallback for environments lacking crypto.subtle
  let h1 = 0xdeadbeef ^ saltHex.length;
  let h2 = 0x41c6ce57 ^ password.length;
  const input = `${saltHex}:${password}:verdant-v1`;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    globalThis.crypto.subtle &&
    typeof TextEncoder !== 'undefined'
  ) {
    try {
      const enc = new TextEncoder();
      const keyMaterial = await globalThis.crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveBits'],
      );
      const saltBytes = hexToBytes(saltHex);
      const derived = await globalThis.crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBytes.buffer as ArrayBuffer,
          iterations: 100000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256,
      );
      return `pbkdf2_${bytesToHex(new Uint8Array(derived))}`;
    } catch {
      return fallbackHash(password, saltHex);
    }
  }
  return fallbackHash(password, saltHex);
}

function readLocalUsers(): LocalAuthRecord[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalAuthRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users: LocalAuthRecord[]): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // Ignore quota errors in restricted frames
  }
}

function readLocalSession(): LocalSessionRecord | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalSessionRecord;
    return parsed?.userId ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalSession(userId: string | null): void {
  try {
    if (!userId) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      const rec: LocalSessionRecord = { userId, issuedAt: new Date().toISOString() };
      localStorage.setItem(SESSION_KEY, JSON.stringify(rec));
    }
  } catch {
    // Ignore storage errors
  }
}

function toLocalAuthUser(record: LocalAuthRecord): AuthUser {
  return {
    id: record.id,
    email: record.email,
    displayName: record.displayName,
    provider: 'local',
    legalAcceptedAt: record.legalAcceptedAt,
    legalVersion: record.legalVersion,
    createdAt: record.createdAt,
  };
}

function mapNeonUser(user: {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  createdAt: Date | string;
  legalAcceptedAt?: string | null;
  legalVersion?: string | null;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.name,
    provider: 'neon',
    legalAcceptedAt: user.legalAcceptedAt ?? undefined,
    legalVersion: user.legalVersion ?? undefined,
    createdAt: typeof user.createdAt === 'string' ? user.createdAt : user.createdAt.toISOString(),
  };
}

export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  if (isNeonAuthEnabled) {
    const result = await authClient.getSession();
    if (result.error) throw new Error(result.error.message);
    return result.data?.user ? mapNeonUser(result.data.user) : null;
  }

  const session = readLocalSession();
  if (!session) return null;
  const users = readLocalUsers();
  const match = users.find((u) => u.id === session.userId);
  if (!match) {
    writeLocalSession(null);
    return null;
  }
  return toLocalAuthUser(match);
}

export async function signUpUser(input: {
  email: string;
  password: string;
  displayName: string;
  legalVersion: string;
}): Promise<{ user?: AuthUser; error?: string }> {
  const email = normalizeEmail(input.email);
  const displayName = input.displayName.trim();
  const legalAcceptedAt = new Date().toISOString();

  if (!email || !email.includes('@')) {
    return { error: 'Please enter a valid email address.' };
  }
  if (!displayName) {
    return { error: 'Please enter your display name.' };
  }
  const strength = evaluatePasswordStrength(input.password);
  if (!strength.checks.minLength || !strength.checks.hasLetter || !strength.checks.hasNumber) {
    return { error: 'Password must be at least 8 characters and include both letters and numbers.' };
  }

  if (isNeonAuthEnabled) {
    const result = await authClient.signUp.email({
      email,
      password: input.password,
      name: displayName,
      legalAcceptedAt,
      legalVersion: input.legalVersion,
    });
    if (result.error) {
      return {
        error:
          result.error.message ||
          result.error.statusText ||
          'Could not create your account. Please try again.',
      };
    }
    if (!result.data?.user) return { error: 'Could not create your account. Please try again.' };
    const user = mapNeonUser(result.data.user);
    user.legalAcceptedAt = legalAcceptedAt;
    user.legalVersion = input.legalVersion;
    return { user };
  }

  const users = readLocalUsers();
  if (users.some((u) => u.email === email)) {
    return { error: 'An account with this email already exists. Please sign in instead.' };
  }

  const passwordSalt = generateSaltHex(16);
  const passwordHash = await hashPassword(input.password, passwordSalt);
  const record: LocalAuthRecord = {
    id: generateUserId(),
    email,
    displayName,
    passwordSalt,
    passwordHash,
    legalAcceptedAt,
    legalVersion: input.legalVersion,
    createdAt: legalAcceptedAt,
  };
  writeLocalUsers([...users, record]);
  writeLocalSession(record.id);
  return { user: toLocalAuthUser(record) };
}

export async function signInUser(input: {
  email: string;
  password: string;
}): Promise<{ user?: AuthUser; error?: string }> {
  const email = normalizeEmail(input.email);
  if (!email || !input.password) {
    return { error: 'Please enter both your email address and password.' };
  }

  if (isNeonAuthEnabled) {
    const result = await authClient.signIn.email({
      email,
      password: input.password,
    });
    if (result.error) {
      return {
        error:
          result.error.message ||
          result.error.statusText ||
          'Sign in failed. Please check your credentials.',
      };
    }
    if (!result.data?.user) return { error: 'Sign in failed. Please check your credentials.' };
    return { user: mapNeonUser(result.data.user) };
  }

  const users = readLocalUsers();
  const match = users.find((u) => u.email === email);
  if (!match) {
    return { error: 'Invalid email address or password.' };
  }
  const candidateHash = await hashPassword(input.password, match.passwordSalt);
  if (candidateHash !== match.passwordHash) {
    return { error: 'Invalid email address or password.' };
  }
  writeLocalSession(match.id);
  return { user: toLocalAuthUser(match) };
}

export async function resetUserPassword(input: {
  email: string;
  newPassword?: string;
}): Promise<{ message?: string; error?: string }> {
  const email = normalizeEmail(input.email);
  if (!input.newPassword && (!email || !email.includes('@'))) {
    return { error: 'Please enter a valid email address.' };
  }

  if (isNeonAuthEnabled) {
    if (input.newPassword) {
      const token = typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('token')
        : null;
      if (!token) {
        return { error: 'This password reset link is invalid or has expired. Request a new one.' };
      }
      const result = await authClient.resetPassword({
        newPassword: input.newPassword,
        token,
      });
      if (result.error) {
        return {
          error:
            result.error.message ||
            result.error.statusText ||
            'Could not process password reset. Please try again.',
        };
      }
      if (typeof window !== 'undefined') window.history.replaceState({}, '', '/');
      return { message: 'Your password has been updated. You can now sign in.' };
    }

    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined,
    });
    if (result.error) {
      return {
        error:
          result.error.message ||
          result.error.statusText ||
          'Could not process password reset. Please try again.',
      };
    }
    return { message: 'Password reset link sent. Check your email inbox to continue.' };
  }

  const newPassword = input.newPassword ?? '';
  const strength = evaluatePasswordStrength(newPassword);
  if (!strength.checks.minLength || !strength.checks.hasLetter || !strength.checks.hasNumber) {
    return {
      error: 'New password must be at least 8 characters and include both letters and numbers.',
    };
  }

  const users = readLocalUsers();
  const idx = users.findIndex((u) => u.email === email);
  if (idx < 0) {
    return { error: 'No local account found for that email address on this browser.' };
  }
  const nextSalt = generateSaltHex(16);
  const nextHash = await hashPassword(newPassword, nextSalt);
  const updated = [...users];
  updated[idx] = { ...updated[idx], passwordSalt: nextSalt, passwordHash: nextHash };
  writeLocalUsers(updated);
  return { message: 'Password updated! You can now sign in with your new password.' };
}

export async function signOutUser(): Promise<void> {
  if (isNeonAuthEnabled) {
    const result = await authClient.signOut();
    if (result.error) throw new Error(result.error.message);
    notifyAuthChanged();
    return;
  }
  writeLocalSession(null);
  notifyAuthChanged();
}

export async function deleteUserAccount(user: AuthUser): Promise<{ error?: string; warning?: string }> {
  if (user.provider === 'neon' && isNeonAuthEnabled) {
    try {
      const response = await fetch('/api/account', {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const result = await response.json() as { error?: string; warning?: string };
      if (!response.ok) return { error: result.error ?? 'Unable to delete your account.' };
      clearUserState(user.id);
      let warning = result.warning;
      try {
        const signOut = await authClient.signOut();
        if (signOut.error) {
          console.warn('Account was deleted, but the browser session could not be cleared remotely', signOut.error);
          warning ??= 'Your account was deleted, but the browser session could not be cleared. Close this tab.';
        }
      } catch (error) {
        console.warn('Account was deleted, but the browser session could not be cleared remotely', error);
        warning ??= 'Your account was deleted, but the browser session could not be cleared. Close this tab.';
      }
      notifyAuthChanged();
      return { warning };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Unable to delete account data right now.',
      };
    }
  }

  const users = readLocalUsers().filter((u) => u.id !== user.id);
  writeLocalUsers(users);
  clearUserState(user.id);
  writeLocalSession(null);
  return {};
}

export function subscribeAuthChanges(cb: (user: AuthUser | null) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const refresh = () => {
    void getCurrentAuthUser().then(cb).catch((error: unknown) => {
      console.error('Unable to refresh the sign-in session', error);
    });
  };
  const refreshForAuthStorageChange = (event: StorageEvent) => {
    if (event.key === SESSION_KEY || event.key === null) refresh();
  };
  window.addEventListener(AUTH_CHANGE_EVENT, refresh);
  window.addEventListener('storage', refreshForAuthStorageChange);
  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, refresh);
    window.removeEventListener('storage', refreshForAuthStorageChange);
  };
}
