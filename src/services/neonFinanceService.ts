import { createEmptyUserState, type VerdantStoreState } from '../data/seedData';
import type { UserProfile } from '../engine/types';

const USER_STORAGE_PREFIX = 'verdant_user_data_v1_';

interface FinanceStateResponse {
  state: VerdantStoreState | null;
  imported?: boolean;
}

export interface LegacySnapshotChoice {
  storageKey: string;
  label: string;
  displayName: string;
  accountCount: number;
  transactionCount: number;
}

interface LegacySnapshot {
  storageKey: string;
  state: VerdantStoreState;
}

export class LegacySnapshotSelectionRequiredError extends Error {
  readonly snapshots: LegacySnapshotChoice[];

  constructor(snapshots: LegacySnapshotChoice[]) {
    super('Choose which saved finance snapshot to import.');
    this.name = 'LegacySnapshotSelectionRequiredError';
    this.snapshots = snapshots;
  }
}

function isFinanceState(value: unknown): value is VerdantStoreState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const state = value as Record<string, unknown>;
  return Boolean(
    state.profile &&
      typeof state.profile === 'object' &&
      Array.isArray(state.categories) &&
      Array.isArray(state.accounts) &&
      Array.isArray(state.bills) &&
      Array.isArray(state.expectedIncome) &&
      Array.isArray(state.installments) &&
      Array.isArray(state.receivables) &&
      Array.isArray(state.transactions) &&
      Array.isArray(state.budgets) &&
      Array.isArray(state.goals) &&
      Array.isArray(state.debts) &&
      Array.isArray(state.insights) &&
      Array.isArray(state.actionPlans) &&
      Array.isArray(state.messages) &&
      Array.isArray(state.dismissedAlertIds),
  );
}

async function requestState(
  method: 'GET' | 'PUT',
  body?: Record<string, unknown>,
): Promise<FinanceStateResponse> {
  const response = await fetch('/api/finance/state', {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json() as FinanceStateResponse & { error?: string };
  if (!response.ok) {
    throw new Error(result.error ?? `Finance data request failed (${response.status}).`);
  }
  return result;
}

function findLegacyStates(email: string): LegacySnapshot[] {
  if (typeof localStorage === 'undefined') return [];
  const normalizedEmail = email.trim().toLowerCase();
  const matches: LegacySnapshot[] = [];

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith(USER_STORAGE_PREFIX)) continue;
    const raw = localStorage.getItem(key);
    if (!raw) continue;

    try {
      const state: unknown = JSON.parse(raw);
      if (
        isFinanceState(state) &&
        state.profile.email?.trim().toLowerCase() === normalizedEmail
      ) {
        matches.push({ storageKey: key, state });
      }
    } catch {
      // Ignore unrelated or malformed browser storage entries.
    }
  }
  return matches;
}

function describeLegacySnapshots(snapshots: LegacySnapshot[]): LegacySnapshotChoice[] {
  return snapshots.map(({ storageKey, state }, index) => ({
    storageKey,
    label: `Browser backup ${index + 1}`,
    displayName: state.profile.displayName || 'Member',
    accountCount: state.accounts.length,
    transactionCount: state.transactions.length,
  }));
}

function attachCurrentProfile(
  state: VerdantStoreState,
  userId: string,
  profileSeed: Partial<UserProfile>,
): VerdantStoreState {
  return {
    ...state,
    profile: {
      ...state.profile,
      id: userId,
      email: profileSeed.email ?? state.profile.email,
      displayName: profileSeed.displayName ?? state.profile.displayName,
      legalAcceptedAt: profileSeed.legalAcceptedAt ?? state.profile.legalAcceptedAt,
      legalVersion: profileSeed.legalVersion ?? state.profile.legalVersion,
    },
  };
}

export async function loadNeonUserState(
  userId: string,
  profileSeed: Partial<UserProfile>,
  selectedLegacyStorageKey?: string,
): Promise<{ state: VerdantStoreState; importedLegacy: boolean }> {
  const response = await requestState('GET');
  if (isFinanceState(response.state)) {
    return {
      state: attachCurrentProfile(response.state, userId, profileSeed),
      importedLegacy: false,
    };
  }

  const legacyStates = findLegacyStates(profileSeed.email ?? '');
  if (legacyStates.length > 1 && !selectedLegacyStorageKey) {
    throw new LegacySnapshotSelectionRequiredError(describeLegacySnapshots(legacyStates));
  }

  const selectedLegacy = selectedLegacyStorageKey
    ? legacyStates.find((snapshot) => snapshot.storageKey === selectedLegacyStorageKey)
    : legacyStates[0];
  if (selectedLegacyStorageKey && !selectedLegacy) {
    throw new Error('The selected browser backup is no longer available. Refresh and choose again.');
  }

  const initialState = selectedLegacy?.state ??
    createEmptyUserState({ ...profileSeed, id: userId });
  const importResult = await requestState('PUT', {
    state: attachCurrentProfile(initialState, userId, profileSeed),
    importLegacy: true,
  }).catch(async (error: unknown) => {
    if (!(error instanceof Error) || !error.message.includes('already exists')) throw error;
    return requestState('GET');
  });

  if (!isFinanceState(importResult.state)) {
    throw new Error('Neon did not return a valid saved finance state.');
  }

  return {
    state: attachCurrentProfile(importResult.state, userId, profileSeed),
    importedLegacy: Boolean(selectedLegacy),
  };
}

export async function saveNeonUserState(
  state: VerdantStoreState,
): Promise<void> {
  await requestState('PUT', { state });
}
