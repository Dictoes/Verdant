import { createInitialSandboxState, type VerdantStoreState } from '../data/seedData';
import {
  buildActionPlan,
  computeFinancialSnapshot,
  detectRecurringCharges,
  generateDeterministicInsights,
} from '../engine/financeEngine';
import { generateFallbackCoachReply, type CoachReply } from '../engine/fallbackCoach';
import type { ActionPlan, CurrencyCode, FinancialSnapshot, Transaction } from '../engine/types';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const SANDBOX_STORAGE_KEY = 'verdant_finance_sandbox_v1';

export function loadSandboxState(): VerdantStoreState {
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VerdantStoreState;
      if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.transactions)) {
        return parsed;
      }
    }
  } catch {
    // Corrupted storage falls back cleanly to initial seed
  }
  const initial = createInitialSandboxState();
  saveSandboxState(initial);
  return initial;
}

export function saveSandboxState(state: VerdantStoreState): void {
  try {
    localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function resetSandboxState(): VerdantStoreState {
  const initial = createInitialSandboxState();
  saveSandboxState(initial);
  return initial;
}

export async function getActiveSessionUser(): Promise<{ id: string; email: string } | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  return { id: user.id, email: user.email ?? 'Member' };
}

export async function signInWithSupabase(
  email: string,
  password: string,
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase is not configured in .env yet.' };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? { error: error.message } : {};
}

export async function signUpWithSupabase(
  email: string,
  password: string,
  displayName: string,
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase is not configured in .env yet.' };
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });
  return error ? { error: error.message } : {};
}

export async function signOutFromSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function requestCoachResponse(params: {
  prompt: string;
  snapshot: FinancialSnapshot;
  state: VerdantStoreState;
  conversationId?: string | null;
  useLiveSupabase: boolean;
}): Promise<CoachReply & { conversationId?: string | null }> {
  if (params.useLiveSupabase && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('ai-coach', {
        body: {
          message: params.prompt,
          conversationId: params.conversationId,
          month: params.state.activeMonth,
          dayOfMonth: params.state.dayOfMonth,
        },
      });
      if (!error && data?.reply) {
        return {
          content: String(data.reply),
          citations: Array.isArray(data.citations) ? data.citations : [],
          modelUsed: String(data.modelUsed ?? 'Gemini 2.5 Flash · Grounded'),
          conversationId: data.conversationId ?? params.conversationId,
        };
      }
    } catch {
      // Seamless deterministic fallback
    }
  }

  const recurring = detectRecurringCharges(params.state.transactions);
  return generateFallbackCoachReply(
    params.prompt,
    params.snapshot,
    params.state.debts,
    params.state.receivables,
    recurring,
    params.state.profile.currency,
  );
}

export function computeInsightsAndPlans(state: VerdantStoreState): {
  insights: VerdantStoreState['insights'];
  plans: ActionPlan[];
} {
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

  const recurring = detectRecurringCharges(state.transactions);
  const generatedInsights = generateDeterministicInsights(snapshot, recurring, state.debts);

  // Preserve status of previously applied/dismissed insights
  const prevStatus = new Map(state.insights.map((i) => [i.fingerprint, i.status]));
  const mergedInsights = generatedInsights.map((ins) => ({
    ...ins,
    status: prevStatus.get(ins.fingerprint) ?? ins.status,
  }));

  const plans: ActionPlan[] = [
    buildActionPlan('budget_builder', snapshot, state.debts),
    buildActionPlan('emergency_fund', snapshot, state.debts),
    buildActionPlan('debt_payoff', snapshot, state.debts),
  ];

  // Preserve step checkboxes on matching plan IDs
  const prevPlans = new Map(state.actionPlans.map((p) => [p.id, p]));
  const mergedPlans = plans.map((p) => {
    const existing = prevPlans.get(p.id);
    if (!existing) return p;
    const prevSteps = new Map(existing.steps.map((s) => [s.id, s.done]));
    return {
      ...p,
      status: existing.status,
      steps: p.steps.map((s) => ({ ...s, done: prevSteps.get(s.id) ?? s.done })),
    };
  });

  return { insights: mergedInsights, plans: mergedPlans };
}

export function exportTransactionsCsv(
  transactions: Transaction[],
  currency: CurrencyCode,
): string {
  const header = `Date,Merchant,Category,Type,Bucket,Amount(${currency} Base),Status`;
  const lines = transactions.map((t) => {
    const escaped = `"${t.merchant.replace(/"/g, '""')}"`;
    const amt = ((t.type === 'expense' ? -t.amountCents : t.amountCents) / 100).toFixed(2);
    return `${t.occurredOn},${escaped},${t.categoryName},${t.type},${t.bucket},${amt},${t.status}`;
  });
  return [header, ...lines].join('\n');
}
