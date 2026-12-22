import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialSandboxState } from '../../data/seedData';
import { computeFinancialSnapshot } from '../../engine/financeEngine';
import { requestCoachResponse } from '../financeService';

function buildFixture() {
  const state = createInitialSandboxState();
  state.profile.email = 'private-user@example.com';
  const snapshot = computeFinancialSnapshot({
    month: state.activeMonth,
    dayOfMonth: state.dayOfMonth,
    daysInMonth: state.daysInMonth,
    accounts: state.accounts,
    transactions: state.transactions,
    budgets: state.budgets,
    bills: state.bills,
    installments: state.installments,
    expectedIncome: state.expectedIncome,
    receivables: state.receivables,
    goals: state.goals,
    debts: state.debts,
    dismissedAlertIds: state.dismissedAlertIds,
    monthlyIncomeFallbackCents: state.profile.monthlyIncomeCents,
  });
  return { state, snapshot };
}

describe('requestCoachResponse Gemini API wiring', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls /api/ai-coach with sanitized account data and returns Gemini 4 Hydrogen reply', async () => {
    const { state, snapshot } = buildFixture();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          reply: 'Your total cash covers your upcoming bills.',
          modelUsed: 'Gemini 4 Hydrogen',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await requestCoachResponse({
      prompt: 'Check my upcoming bill deadlines',
      snapshot,
      state,
      cloudEnabled: true,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/ai-coach');
    expect(init?.method).toBe('POST');

    const sentBody = String(init?.body ?? '');
    expect(sentBody).not.toContain('private-user@example.com');
    expect(sentBody).not.toContain(state.profile.id);

    const parsed = JSON.parse(sentBody);
    expect(parsed.prompt).toBe('Check my upcoming bill deadlines');
    expect(parsed.currency).toBe(state.profile.currency);
    expect(Array.isArray(parsed.accounts)).toBe(true);

    expect(res.content).toBe('Your total cash covers your upcoming bills.');
    expect(res.modelUsed).toBe('Gemini 4 Hydrogen');
  });

  it('falls back cleanly to local coach when /api/ai-coach returns 503', async () => {
    const { state, snapshot } = buildFixture();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'GEMINI_API_KEY is not configured' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const res = await requestCoachResponse({
      prompt: 'List my accounts',
      snapshot,
      state,
      cloudEnabled: true,
    });

    expect(res.content.length).toBeGreaterThan(0);
    expect(res.modelUsed).not.toBe('Gemini 4 Hydrogen');
  });

  it('falls back cleanly when fetch rejects with a network error', async () => {
    const { state, snapshot } = buildFixture();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'));

    const res = await requestCoachResponse({
      prompt: 'List my accounts',
      snapshot,
      state,
      cloudEnabled: true,
    });

    expect(res.content.length).toBeGreaterThan(0);
  });
});
