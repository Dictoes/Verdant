import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteUserAccount,
  evaluatePasswordStrength,
  getCurrentAuthUser,
  resetUserPassword,
  signInUser,
  signOutUser,
  signUpUser,
  subscribeAuthChanges,
} from '../authService';
import { getUserStorageKey, loadUserState, saveUserState } from '../financeService';

describe('authService & isolated per-user storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('evaluates password strength rules accurately', () => {
    expect(evaluatePasswordStrength('abc').score).toBeLessThanOrEqual(1);
    const strong = evaluatePasswordStrength('Verdant2026!');
    expect(strong.checks.minLength).toBe(true);
    expect(strong.checks.hasLetter).toBe(true);
    expect(strong.checks.hasNumber).toBe(true);
    expect(strong.score).toBeGreaterThanOrEqual(3);
  });

  it('only refreshes auth state for auth-related storage changes', async () => {
    const onAuthChange = vi.fn();
    const unsubscribe = subscribeAuthChanges(onAuthChange);
    const flushStorageRefresh = () => new Promise<void>((resolve) => {
      window.setTimeout(resolve, 0);
    });

    window.dispatchEvent(new StorageEvent('storage', { key: 'verdant_user_data_v1_other' }));
    await flushStorageRefresh();
    expect(onAuthChange).not.toHaveBeenCalled();

    window.dispatchEvent(new StorageEvent('storage', { key: 'verdant_auth_session_v1' }));
    await flushStorageRefresh();
    expect(onAuthChange).toHaveBeenCalledOnce();
    expect(onAuthChange).toHaveBeenCalledWith(null);
    unsubscribe();
  });

  it('registers users, prevents duplicates, and verifies sign in credentials', async () => {
    const signup = await signUpUser({
      email: 'Alice@Example.com',
      password: 'Password123',
      displayName: 'Alice',
      legalVersion: '2026-12-v1',
    });
    expect(signup.error).toBeUndefined();
    expect(signup.user?.email).toBe('alice@example.com');
    expect(signup.user?.legalVersion).toBe('2026-12-v1');

    const dup = await signUpUser({
      email: 'alice@example.com',
      password: 'Password456',
      displayName: 'Alice Clone',
      legalVersion: '2026-12-v1',
    });
    expect(dup.error).toBeDefined();

    await signOutUser();
    expect(await getCurrentAuthUser()).toBeNull();

    const wrongPw = await signInUser({ email: 'alice@example.com', password: 'WrongPassword1' });
    expect(wrongPw.error).toBeDefined();

    const ok = await signInUser({ email: 'alice@example.com', password: 'Password123' });
    expect(ok.error).toBeUndefined();
    expect(ok.user?.displayName).toBe('Alice');
  });

  it('keeps separate accounts completely isolated with clean empty initial state', async () => {
    const userA = (
      await signUpUser({
        email: 'usera@example.com',
        password: 'Password123',
        displayName: 'User A',
        legalVersion: '2026-12-v1',
      })
    ).user!;

    const stateA = loadUserState(userA.id, { displayName: userA.displayName, email: userA.email });
    expect(stateA.accounts).toEqual([]);
    expect(stateA.transactions).toEqual([]);
    expect(stateA.profile.onboardingCompleted).toBe(false);

    saveUserState(userA.id, {
      ...stateA,
      accounts: [
        {
          id: 'acc-a1',
          bankKey: 'bpi',
          institutionName: 'BPI',
          accountName: 'Alice Secret Savings',
          accountType: 'savings',
          last4: '1111',
          expiry: '12/29',
          network: 'visa',
          balanceCents: 500000,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    });

    await signOutUser();

    const userB = (
      await signUpUser({
        email: 'userb@example.com',
        password: 'Password123',
        displayName: 'User B',
        legalVersion: '2026-12-v1',
      })
    ).user!;

    const stateB = loadUserState(userB.id, { displayName: userB.displayName, email: userB.email });
    expect(stateB.accounts).toEqual([]);
    expect(getUserStorageKey(userA.id)).not.toBe(getUserStorageKey(userB.id));
  });

  it('supports password reset and deletes only the target account data', async () => {
    const userA = (
      await signUpUser({
        email: 'reset@example.com',
        password: 'OldPassword1',
        displayName: 'Reset Me',
        legalVersion: '2026-12-v1',
      })
    ).user!;
    const userB = (
      await signUpUser({
        email: 'keep@example.com',
        password: 'KeepPassword1',
        displayName: 'Keep Me',
        legalVersion: '2026-12-v1',
      })
    ).user!;

    loadUserState(userA.id, { displayName: userA.displayName });
    loadUserState(userB.id, { displayName: userB.displayName });

    const reset = await resetUserPassword({
      email: 'reset@example.com',
      newPassword: 'NewPassword2',
    });
    expect(reset.error).toBeUndefined();

    const oldSignIn = await signInUser({ email: 'reset@example.com', password: 'OldPassword1' });
    expect(oldSignIn.error).toBeDefined();

    const newSignIn = await signInUser({ email: 'reset@example.com', password: 'NewPassword2' });
    expect(newSignIn.user?.id).toBe(userA.id);

    const del = await deleteUserAccount(userA);
    expect(del.error).toBeUndefined();
    expect(localStorage.getItem(getUserStorageKey(userA.id))).toBeNull();
    expect(localStorage.getItem(getUserStorageKey(userB.id))).not.toBeNull();

    const deletedSignIn = await signInUser({ email: 'reset@example.com', password: 'NewPassword2' });
    expect(deletedSignIn.error).toBeDefined();

    const keptSignIn = await signInUser({ email: 'keep@example.com', password: 'KeepPassword1' });
    expect(keptSignIn.user?.id).toBe(userB.id);
  });
});
