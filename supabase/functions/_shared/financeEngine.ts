// Deno-compatible deterministic financial math shared between Supabase Edge Functions.
// Mirrors src/engine/financeEngine.ts and src/engine/fallbackCoach.ts with zero external deps.

export interface SnapshotContext {
  month: string;
  dayOfMonth: number;
  daysInMonth: number;
  currency: string;
  liquidCashCents: number;
  incomeCents: number;
  expenseCents: number;
  netCashFlowCents: number;
  unpaidBillsCents: number;
  unpaidInstallmentsCents: number;
  owedToMeCents: number;
  totalBudgetCents: number;
  safeToSpendCents: number;
  essentialMonthlyCents: number;
  emergencyCurrentCents: number;
  emergencyRunwayMonths: number;
  endOfMonthProjectedCents: number;
  alerts: {
    id: string;
    alertType: string;
    severity: string;
    title: string;
    amountCents: number;
  }[];
  budgetStatus: {
    categoryId: string;
    categoryName: string;
    limitCents: number;
    spentCents: number;
    pct: number;
    projectedCents: number;
    status: string;
  }[];
  topDebts: {
    name: string;
    balanceCents: number;
    aprBps: number;
    minPaymentCents: number;
  }[];
}

export interface Citation {
  label: string;
  cents?: number;
  raw?: string;
}

export function formatCentsForDisplay(cents: number, currency: string): string {
  const rates: Record<string, { sym: string; rate: number; dec: number }> = {
    USD: { sym: '$', rate: 1, dec: 2 },
    PHP: { sym: '₱', rate: 56, dec: 2 },
    EUR: { sym: '€', rate: 0.92, dec: 2 },
    GBP: { sym: '£', rate: 0.79, dec: 2 },
    CAD: { sym: 'CA$', rate: 1.38, dec: 2 },
    AUD: { sym: 'A$', rate: 1.52, dec: 2 },
    JPY: { sym: '¥', rate: 152, dec: 0 },
    SGD: { sym: 'S$', rate: 1.34, dec: 2 },
  };
  const cfg = rates[currency] ?? rates.USD;
  const val = (cents / 100) * cfg.rate;
  const abs = Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: cfg.dec,
    maximumFractionDigits: cfg.dec,
  });
  return `${val < 0 ? '-' : ''}${cfg.sym}${abs}`;
}

export function buildAnonymizedSnapshot(params: {
  month: string;
  dayOfMonth: number;
  daysInMonth: number;
  currency: string;
  monthlyIncomeFallbackCents: number;
  accounts: Array<{ id: string; institution_name: string; account_type: string; last4: string; balance_cents: number }>;
  transactions: Array<{ category_id: string | null; category_name: string; type: string; amount_cents: number; occurred_on: string }>;
  budgets: Array<{ category_id: string | null; category_name: string; bucket: string; month: string; limit_cents: number }>;
  bills: Array<{ id: string; name: string; amount_cents: number; due_day: number; account_id: string | null; remind_days_before: number; is_active: boolean; last_paid_month: string | null }>;
  installments: Array<{ monthly_cents: number; paid_months: number; total_months: number; last_paid_month: string | null }>;
  receivables: Array<{ amount_cents: number; collected: boolean }>;
  goals: Array<{ goal_type: string; current_cents: number; monthly_contribution_cents: number }>;
  debts: Array<{ name: string; balance_cents: number; apr_bps: number; min_payment_cents: number }>;
}): SnapshotContext {
  const { month, dayOfMonth, daysInMonth, currency } = params;
  const monthTx = params.transactions.filter((t) => String(t.occurred_on).startsWith(month));

  let incomeCents = 0;
  let expenseCents = 0;
  const spendByCat = new Map<string, number>();

  for (const t of monthTx) {
    if (t.type === 'income') incomeCents += Number(t.amount_cents);
    else {
      expenseCents += Number(t.amount_cents);
      const key = t.category_id ?? t.category_name;
      spendByCat.set(key, (spendByCat.get(key) ?? 0) + Number(t.amount_cents));
    }
  }

  const liquidCashCents = params.accounts
    .filter((a) => a.account_type !== 'credit')
    .reduce((s, a) => s + Number(a.balance_cents), 0);

  const unpaidBills = params.bills.filter((b) => b.is_active && b.last_paid_month !== month);
  const unpaidBillsCents = unpaidBills.reduce((s, b) => s + Number(b.amount_cents), 0);

  const unpaidInstallmentsCents = params.installments
    .filter((i) => i.last_paid_month !== month && i.paid_months < i.total_months)
    .reduce((s, i) => s + Number(i.monthly_cents), 0);

  const owedToMeCents = params.receivables
    .filter((r) => !r.collected)
    .reduce((s, r) => s + Number(r.amount_cents), 0);

  const monthBudgets = params.budgets.filter((b) => b.month === month);
  const totalBudgetCents = monthBudgets.reduce((s, b) => s + Number(b.limit_cents), 0);
  const plannedSavingsCents = params.goals.reduce((s, g) => s + Number(g.monthly_contribution_cents), 0);
  const minDebtCents = params.debts.reduce((s, d) => s + Number(d.min_payment_cents), 0);
  const effectiveIncome = incomeCents > 0 ? incomeCents : params.monthlyIncomeFallbackCents;
  const safeToSpendCents = Math.max(
    0,
    effectiveIncome - Math.max(expenseCents, totalBudgetCents) - plannedSavingsCents - minDebtCents,
  );

  const paceRatio = Math.max(1, dayOfMonth) / Math.max(1, daysInMonth);
  const budgetStatus = monthBudgets.map((b) => {
    const key = b.category_id ?? b.category_name;
    const spentCents = spendByCat.get(key) ?? 0;
    const limitCents = Number(b.limit_cents);
    const pct = limitCents > 0 ? spentCents / limitCents : 0;
    const projectedCents = Math.round(spentCents / paceRatio);
    let status = 'healthy';
    if (spentCents > limitCents) status = 'over';
    else if (b.category_name !== 'Housing' && pct > paceRatio + 0.15) status = 'pacing_high';
    return {
      categoryId: String(b.category_id ?? b.category_name),
      categoryName: b.category_name,
      limitCents,
      spentCents,
      pct,
      projectedCents,
      status,
    };
  });

  const needsBudgetCents = monthBudgets
    .filter((b) => b.bucket === 'needs')
    .reduce((s, b) => s + Number(b.limit_cents), 0);
  const essentialMonthlyCents = Math.max(150000, needsBudgetCents || 250000);
  const efGoal = params.goals.find((g) => g.goal_type === 'emergency');
  const emergencyCurrentCents = Number(efGoal?.current_cents ?? 0);
  const emergencyRunwayMonths = emergencyCurrentCents / essentialMonthlyCents;

  const alerts: SnapshotContext['alerts'] = [];
  for (const bill of unpaidBills) {
    const diff = bill.due_day - dayOfMonth;
    const acc = params.accounts.find((a) => a.id === bill.account_id);
    if (diff < 0) {
      alerts.push({
        id: `bill-overdue-${bill.id}`,
        alertType: 'overdue',
        severity: 'critical',
        title: `${bill.name} — Past Due (Day ${bill.due_day})`,
        amountCents: Number(bill.amount_cents),
      });
    } else if (diff <= bill.remind_days_before) {
      alerts.push({
        id: `bill-soon-${bill.id}`,
        alertType: 'due_soon',
        severity: diff <= 1 ? 'warning' : 'info',
        title: `${bill.name} — Due Day ${bill.due_day}`,
        amountCents: Number(bill.amount_cents),
      });
    }
    if (acc && acc.account_type !== 'credit' && Number(acc.balance_cents) < Number(bill.amount_cents)) {
      alerts.push({
        id: `bill-shortfall-${bill.id}`,
        alertType: 'funding_gap',
        severity: 'critical',
        title: `${acc.institution_name} (•••• ${acc.last4}) short for ${bill.name}`,
        amountCents: Number(bill.amount_cents) - Number(acc.balance_cents),
      });
    }
  }

  return {
    month,
    dayOfMonth,
    daysInMonth,
    currency,
    liquidCashCents,
    incomeCents,
    expenseCents,
    netCashFlowCents: incomeCents - expenseCents,
    unpaidBillsCents,
    unpaidInstallmentsCents,
    owedToMeCents,
    totalBudgetCents,
    safeToSpendCents,
    essentialMonthlyCents,
    emergencyCurrentCents,
    emergencyRunwayMonths,
    endOfMonthProjectedCents: liquidCashCents - unpaidBillsCents - unpaidInstallmentsCents,
    alerts,
    budgetStatus,
    topDebts: [...params.debts]
      .sort((a, b) => b.apr_bps - a.apr_bps)
      .map((d) => ({
        name: d.name,
        balanceCents: Number(d.balance_cents),
        aprBps: Number(d.apr_bps),
        minPaymentCents: Number(d.min_payment_cents),
      })),
  };
}

export function deterministicCoachReply(
  prompt: string,
  snap: SnapshotContext,
): { content: string; citations: Citation[] } {
  const fmt = (c: number) => formatCentsForDisplay(c, snap.currency);
  const lower = prompt.toLowerCase();
  const amtMatch = /[$₱€£]?\s?(\d{2,7}(?:,\d{3})*(?:\.\d{1,2})?)/.exec(prompt);

  if (amtMatch && /\b(afford|buy|purchase|flight|laptop|spend)\b/.test(lower)) {
    const purchaseCents = Math.round(Number.parseFloat(amtMatch[1].replace(/,/g, '')) * 100);
    const rem = snap.safeToSpendCents - purchaseCents;
    const verdict = rem >= 20000 ? 'Comfortable' : rem >= 0 ? 'Stretch (Tight Margin)' : 'Not Recommended';
    return {
      content: `**Affordability Verdict: ${verdict}**\n\nAfter reserving **${fmt(snap.unpaidBillsCents + snap.unpaidInstallmentsCents)}** for unpaid bills and installments, a **${fmt(purchaseCents)}** purchase leaves **${fmt(rem)}** in Safe-to-Spend surplus while keeping your **${snap.emergencyRunwayMonths.toFixed(1)}-month** emergency reserve intact.`,
      citations: [
        { label: 'Evaluated Purchase', cents: purchaseCents },
        { label: 'Safe-to-Spend Before', cents: snap.safeToSpendCents },
        { label: 'Buffer After Purchase', cents: rem },
      ],
    };
  }

  return {
    content: `You currently hold **${fmt(snap.liquidCashCents)}** in liquid cash, **${fmt(snap.safeToSpendCents)}** Safe-to-Spend, and **${snap.alerts.length}** active bill alert(s). Unpaid monthly commitments total **${fmt(snap.unpaidBillsCents + snap.unpaidInstallmentsCents)}**.`,
    citations: [
      { label: 'Liquid Cash', cents: snap.liquidCashCents },
      { label: 'Safe to Spend', cents: snap.safeToSpendCents },
      { label: 'Unpaid Commitments', cents: snap.unpaidBillsCents + snap.unpaidInstallmentsCents },
    ],
  };
}
