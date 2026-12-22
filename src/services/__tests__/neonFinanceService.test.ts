import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyUserState } from '../../data/seedData';
import { loadNeonUserState } from '../neonFinanceService';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('loadNeonUserState', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('imports one legacy snapshot only when its saved email matches', async () => {
    const legacy = createEmptyUserState({
      id: 'old-local-id',
      email: 'member@example.com',
      displayName: 'Member',
    });
    legacy.transactions.push({
      id: 'legacy-tx',
      accountId: '',
      categoryId: 'cat-shopping',
      categoryName: 'Shopping',
      type: 'expense',
      bucket: 'wants',
      amountCents: 4599,
      merchant: 'Legacy Store',
      occurredOn: '2026-03-10',
      isRecurring: false,
      source: 'manual',
      status: 'Cleared',
    });
    localStorage.setItem('verdant_user_data_v1_old-local-id', JSON.stringify(legacy));
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ state: null }))
      .mockImplementationOnce(async (_input, init) => {
        const request = JSON.parse(String(init?.body)) as {
          importLegacy: boolean;
          state: typeof legacy;
        };
        expect(request.importLegacy).toBe(true);
        expect(request.state.profile.id).toBe('better-auth-user');
        expect(request.state.transactions).toHaveLength(1);
        return jsonResponse({ state: request.state, imported: true }, 201);
      });

    const result = await loadNeonUserState('better-auth-user', {
      email: 'MEMBER@example.com',
      displayName: 'Member',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.importedLegacy).toBe(true);
    expect(result.state.transactions[0].merchant).toBe('Legacy Store');
    expect(result.state.profile.id).toBe('better-auth-user');
  });

  it('does not import browser data when the Neon account already has state', async () => {
    const remote = createEmptyUserState({
      id: 'neon-user',
      email: 'member@example.com',
      displayName: 'Member',
    });
    remote.transactions.push({
      id: 'remote-tx',
      accountId: '',
      categoryId: 'cat-shopping',
      categoryName: 'Shopping',
      type: 'expense',
      bucket: 'wants',
      amountCents: 1200,
      merchant: 'Remote Store',
      occurredOn: '2026-03-11',
      isRecurring: false,
      source: 'manual',
      status: 'Cleared',
    });
    localStorage.setItem(
      'verdant_user_data_v1_old-local-id',
      JSON.stringify(createEmptyUserState({
        id: 'old-local-id',
        email: 'member@example.com',
        displayName: 'Member',
      })),
    );
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ state: remote }));

    const result = await loadNeonUserState('neon-user', { email: 'member@example.com' });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.importedLegacy).toBe(false);
    expect(result.state.transactions[0].merchant).toBe('Remote Store');
  });

  it('reports choices rather than choosing between ambiguous legacy snapshots', async () => {
    const legacy = createEmptyUserState({
      id: 'local-user',
      email: 'member@example.com',
      displayName: 'Member',
    });
    localStorage.setItem('verdant_user_data_v1_one', JSON.stringify(legacy));
    localStorage.setItem('verdant_user_data_v1_two', JSON.stringify(legacy));
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ state: null }));

    await expect(loadNeonUserState('neon-user', { email: 'member@example.com' }))
      .rejects.toMatchObject({
        name: 'LegacySnapshotSelectionRequiredError',
        snapshots: [
          {
            label: expect.any(String),
            displayName: 'Member',
            accountCount: 0,
            transactionCount: 0,
          },
          {
            label: expect.any(String),
            displayName: 'Member',
            accountCount: 0,
            transactionCount: 0,
          },
        ],
      });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('imports only the chosen snapshot and leaves the other browser backup in place', async () => {
    const first = createEmptyUserState({
      id: 'local-one',
      email: 'member@example.com',
      displayName: 'Older Backup',
    });
    const second = createEmptyUserState({
      id: 'local-two',
      email: 'member@example.com',
      displayName: 'Current Backup',
    });
    second.transactions.push({
      id: 'chosen-tx',
      accountId: '',
      categoryId: 'cat-shopping',
      categoryName: 'Shopping',
      type: 'expense',
      bucket: 'wants',
      amountCents: 4599,
      merchant: 'Chosen Store',
      occurredOn: '2026-03-10',
      isRecurring: false,
      source: 'manual',
      status: 'Cleared',
    });
    localStorage.setItem('verdant_user_data_v1_one', JSON.stringify(first));
    localStorage.setItem('verdant_user_data_v1_two', JSON.stringify(second));
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ state: null }))
      .mockImplementationOnce(async (_input, init) => {
        const request = JSON.parse(String(init?.body)) as {
          importLegacy: boolean;
          state: typeof second;
        };
        expect(request.importLegacy).toBe(true);
        expect(request.state.transactions.map((transaction) => transaction.merchant))
          .toEqual(['Chosen Store']);
        return jsonResponse({ state: request.state, imported: true }, 201);
      });

    const result = await loadNeonUserState(
      'neon-user',
      { email: 'member@example.com' },
      'verdant_user_data_v1_two',
    );

    expect(result.importedLegacy).toBe(true);
    expect(result.state.transactions[0].merchant).toBe('Chosen Store');
    expect(localStorage.getItem('verdant_user_data_v1_one')).not.toBeNull();
    expect(localStorage.getItem('verdant_user_data_v1_two')).not.toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
