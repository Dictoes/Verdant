import { createEmptyUserState, type VerdantStoreState } from '../data/seedData';
import {
  CURRENCY_CATALOG,
  formatMoney,
  usdBaseCentsToCurrencyAmount,
} from '../engine/currency';
import {
  buildActionPlan,
  computeFinancialSnapshot,
  detectRecurringCharges,
  generateDeterministicInsights,
} from '../engine/financeEngine';
import { generateFallbackCoachReply, type CoachReply } from '../engine/fallbackCoach';
import type {
  ActionPlan,
  CurrencyCode,
  FinancialSnapshot,
  Transaction,
  UserProfile,
} from '../engine/types';

const USER_STORAGE_PREFIX = 'verdant_user_data_v1_';

export function getUserStorageKey(userId: string): string {
  return `${USER_STORAGE_PREFIX}${userId}`;
}

export function loadUserState(
  userId: string,
  profileSeed: Partial<UserProfile>,
): VerdantStoreState {
  const key = getUserStorageKey(userId);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as VerdantStoreState;
      if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.transactions)) {
        return {
          ...parsed,
          profile: {
            ...parsed.profile,
            id: userId,
            email: profileSeed.email ?? parsed.profile.email,
            legalAcceptedAt: profileSeed.legalAcceptedAt ?? parsed.profile.legalAcceptedAt,
            legalVersion: profileSeed.legalVersion ?? parsed.profile.legalVersion,
          },
        };
      }
    }
  } catch {
    // Corrupted per-user cache falls back cleanly to an isolated empty workspace
  }
  const initial = createEmptyUserState({ ...profileSeed, id: userId });
  saveUserState(userId, initial);
  return initial;
}

export function saveUserState(userId: string, state: VerdantStoreState): void {
  if (!userId) return;
  try {
    localStorage.setItem(getUserStorageKey(userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function clearUserState(userId: string): void {
  if (!userId) return;
  try {
    localStorage.removeItem(getUserStorageKey(userId));
  } catch {
    // Ignore storage errors
  }
}

function buildSanitizedCoachPayload(
  prompt: string,
  snapshot: FinancialSnapshot,
  state: VerdantStoreState,
) {
  const currency = state.profile.currency;
  const fmt = (cents: number) => formatMoney(cents, currency);
  const accountById = new Map(state.accounts.map((a) => [a.id, a.institutionName]));

  return {
    prompt,
    tone: state.profile.coachTone,
    currency,
    month: state.activeMonth,
    summary: {
      liquidCash: fmt(snapshot.liquidCashCents),
      monthlyIncome: fmt(snapshot.incomeCents),
      monthlyExpenses: fmt(snapshot.expenseCents),
      netCashFlow: fmt(snapshot.netCashFlowCents),
      safeToSpend: fmt(snapshot.safeToSpendCents),
      unpaidBills: fmt(snapshot.unpaidBillsCents),
      unpaidInstallments: fmt(snapshot.unpaidInstallmentsCents),
      owedToMe: fmt(snapshot.owedToMeCents),
      emergencyRunwayMonths: Number(snapshot.emergencyRunwayMonths.toFixed(2)),
      endOfMonthProjected: fmt(snapshot.endOfMonthProjectedCents),
    },
    accounts: state.accounts.slice(0, 30).map((a) => ({
      institution: a.institutionName,
      name: a.accountName,
      type: a.accountType,
      balance: fmt(a.balanceCents),
      ...(a.creditLimitCents != null ? { creditLimit: fmt(a.creditLimitCents) } : {}),
    })),
    budgets: snapshot.budgetStatus.slice(0, 30).map((b) => ({
      category: b.categoryName,
      bucket: b.bucket,
      spent: fmt(b.spentCents),
      limit: fmt(b.limitCents),
      pctUsed: Number(b.pct.toFixed(1)),
      status: b.status,
    })),
    bills: state.bills
      .filter((b) => b.isActive)
      .slice(0, 30)
      .map((b) => ({
        name: b.name,
        amount: fmt(b.amountCents),
        dueDay: b.dueDay,
        paid: b.lastPaidMonth === state.activeMonth,
        account: accountById.get(b.accountId) ?? 'Primary account',
      })),
    debts: state.debts.slice(0, 20).map((d) => ({
      name: d.name,
      type: d.debtType,
      balance: fmt(d.balanceCents),
      aprPct: Number((d.aprBps / 100).toFixed(2)),
      minPayment: fmt(d.minPaymentCents),
    })),
    goals: state.goals.slice(0, 20).map((g) => ({
      name: g.name,
      current: fmt(g.currentCents),
      target: fmt(g.targetCents),
      monthlyContribution: fmt(g.monthlyContributionCents),
    })),
    receivables: state.receivables.slice(0, 20).map((r) => ({
      person: r.person,
      amount: fmt(r.amountCents),
      note: r.note,
      collected: r.collected,
    })),
    recentTransactions: state.transactions.slice(0, 15).map((t) => ({
      date: t.occurredOn,
      merchant: t.merchant,
      category: t.categoryName,
      type: t.type,
      amount: fmt(t.amountCents),
    })),
    alerts: snapshot.alerts
      .filter((a) => a.status === 'active')
      .slice(0, 15)
      .map((a) => ({
        title: a.title,
        detail: a.message,
        severity: a.severity,
      })),
  };
}

export interface CoachQuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  resetAt: string;
}

export async function fetchCoachStatus(): Promise<{
  configured: boolean;
  model: string;
  quota?: CoachQuotaStatus;
} | null> {
  if (
    typeof globalThis.fetch !== 'function' ||
    import.meta.env?.MODE === 'test'
  ) {
    return null;
  }
  try {
    const res = await globalThis.fetch('/api/ai-coach/status', {
      credentials: 'same-origin',
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      configured: boolean;
      model: string;
      quota?: CoachQuotaStatus;
    };
  } catch {
    return null;
  }
}

export interface ScannedReceipt {
  merchant: string;
  amount: number;
  currency: CurrencyCode;
  type: 'expense' | 'income';
  categoryName: string;
  bankHint: string;
  occurredOn: string;
  confidence: 'high' | 'medium' | 'low';
}

export async function scanReceiptWithAi(input: {
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  defaultCurrency: CurrencyCode;
  defaultDate: string;
}): Promise<{
  receipt?: ScannedReceipt;
  modelUsed?: string;
  quota?: CoachQuotaStatus;
  error?: string;
}> {
  if (typeof globalThis.fetch !== 'function') {
    return { error: 'Receipt scanning is unavailable in this browser.' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 16_000);
  try {
    const res = await globalThis.fetch('/api/scan-receipt', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      receipt?: ScannedReceipt;
      modelUsed?: string;
      quota?: CoachQuotaStatus;
      error?: string;
    };
    if (!res.ok || !data.receipt) {
      return {
        error: data.error ?? 'Could not scan that receipt image.',
        quota: data.quota,
      };
    }
    return {
      receipt: data.receipt,
      modelUsed: data.modelUsed,
      quota: data.quota,
    };
  } catch {
    return { error: 'Receipt scan timed out. Please try a smaller or clearer image.' };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function requestCoachResponse(params: {
  prompt: string;
  snapshot: FinancialSnapshot;
  state: VerdantStoreState;
  conversationId?: string | null;
  cloudEnabled: boolean;
}): Promise<CoachReply & { conversationId?: string | null; quota?: CoachQuotaStatus }> {
  const recurring = detectRecurringCharges(params.state.transactions);
  const fallback = generateFallbackCoachReply(
    params.prompt,
    params.snapshot,
    params.state.debts,
    params.state.receivables,
    recurring,
    params.state.profile.currency,
    {
      accounts: params.state.accounts,
      transactions: params.state.transactions,
      bills: params.state.bills,
      goals: params.state.goals,
      installments: params.state.installments,
      profile: params.state.profile,
    },
  );

  if (params.cloudEnabled && typeof globalThis.fetch === 'function') {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    try {
      const payload = buildSanitizedCoachPayload(params.prompt, params.snapshot, params.state);
      const res = await globalThis.fetch('/api/ai-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (res.status === 429) {
        const data = (await res.json().catch(() => ({}))) as {
          reason?: 'daily' | 'burst';
          retryAfterSec?: number;
          quota?: CoachQuotaStatus;
        };
        const isDaily = data.reason === 'daily';
        return {
          content: isDaily
            ? `You have used all **${data.quota?.limit ?? 25}** AI replies for today. Your quota resets at midnight UTC. Direct commands like *"Add 500 on my GCash"* still work immediately.`
            : `Please wait about **${data.retryAfterSec ?? 15}s** before sending another AI question.`,
          citations: [],
          modelUsed: 'AI Quota Limit',
          conversationId: params.conversationId,
          quota: data.quota,
        };
      }
      if (res.ok) {
        const data = (await res.json()) as {
          reply?: unknown;
          modelUsed?: unknown;
          quota?: CoachQuotaStatus;
        };
        if (typeof data?.reply === 'string' && data.reply.trim()) {
          return {
            content: data.reply.trim(),
            citations: fallback.citations,
            modelUsed:
              typeof data.modelUsed === 'string' && data.modelUsed.trim()
                ? data.modelUsed.trim()
                : 'Gemini 3.5 Flash-Lite',
            conversationId: params.conversationId,
            quota: data.quota,
          };
        }
      }
    } catch {
      // Use the deterministic fallback when the hosted AI route is unavailable.
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return fallback;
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
  const meta = CURRENCY_CATALOG[currency] ?? CURRENCY_CATALOG.USD;
  const header = `Date,Merchant,Category,Type,Bucket,Amount(${currency}),Status`;
  const lines = transactions.map((t) => {
    const escaped = `"${t.merchant.replace(/"/g, '""')}"`;
    const converted = usdBaseCentsToCurrencyAmount(t.amountCents, currency);
    const signed = t.type === 'expense' ? -Math.abs(converted) : converted;
    const amt = signed.toFixed(meta.decimals);
    return `${t.occurredOn},${escaped},${t.categoryName},${t.type},${t.bucket},${amt},${t.status}`;
  });
  return [header, ...lines].join('\n');
}

export function exportMonthlySummaryReport(
  state: VerdantStoreState,
  snapshot: FinancialSnapshot,
): string {
  const currency = state.profile.currency;
  const fmt = (cents: number) => formatMoney(cents, currency);
  const lines: string[] = [
    `Verdant Finance Monthly Summary (${state.activeMonth})`,
    `Display Currency: ${currency}`,
    `Generated: ${new Date().toISOString().slice(0, 10)}`,
    '',
    'OVERVIEW',
    `- Liquid Cash: ${fmt(snapshot.liquidCashCents)}`,
    `- Safe to Spend: ${fmt(snapshot.safeToSpendCents)}`,
    `- Monthly Income: ${fmt(snapshot.incomeCents)}`,
    `- Monthly Expenses: ${fmt(snapshot.expenseCents)}`,
    `- Net Cash Flow: ${fmt(snapshot.netCashFlowCents)}`,
    `- Savings Rate: ${snapshot.savingsRatePct}%`,
    `- Emergency Runway: ${snapshot.emergencyRunwayMonths.toFixed(1)} months`,
    '',
    'ACCOUNTS',
  ];

  if (state.accounts.length === 0) {
    lines.push('- No accounts connected');
  } else {
    for (const acc of state.accounts) {
      lines.push(`- ${acc.institutionName} (${acc.accountName}): ${fmt(acc.balanceCents)}`);
    }
  }

  lines.push('', 'BUDGETS');
  if (snapshot.budgetStatus.length === 0) {
    lines.push('- No budgets configured');
  } else {
    for (const b of snapshot.budgetStatus) {
      const pct = Math.round(b.pct * 100);
      lines.push(`- ${b.categoryName} (${b.bucket}): ${fmt(b.spentCents)} / ${fmt(b.limitCents)} (${pct}%)`);
    }
  }

  lines.push('', 'BILLS');
  const activeBills = state.bills.filter((b) => b.isActive);
  if (activeBills.length === 0) {
    lines.push('- No bills scheduled');
  } else {
    for (const bill of activeBills) {
      const status = bill.lastPaidMonth === state.activeMonth ? 'Paid' : 'Unpaid';
      lines.push(`- ${bill.name} (Day ${bill.dueDay}): ${fmt(bill.amountCents)} [${status}]`);
    }
  }

  lines.push('', 'DEBTS');
  if (state.debts.length === 0) {
    lines.push('- No active debts tracked');
  } else {
    for (const debt of state.debts) {
      lines.push(
        `- ${debt.name}: ${fmt(debt.balanceCents)} (${(debt.aprBps / 100).toFixed(2)}% APR, min ${fmt(debt.minPaymentCents)}/mo)`,
      );
    }
  }

  return lines.join('\n');
}
