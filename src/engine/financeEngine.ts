import type {
  ActionPlan,
  AffordabilityResult,
  BillNotification,
  Budget,
  CategoryBudgetStatus,
  Debt,
  DebtPayoffPoint,
  DebtPayoffResult,
  DebtStrategy,
  ExpectedIncome,
  FinancialSnapshot,
  ForecastEvent,
  Installment,
  MonthlyBill,
  Receivable,
  RecurringCharge,
  SavingsGoal,
  SpendingInsight,
  Transaction,
  VirtualAccount,
} from './types';

export interface SnapshotInput {
  month: string; // YYYY-MM
  dayOfMonth: number;
  daysInMonth: number;
  accounts: VirtualAccount[];
  transactions: Transaction[];
  budgets: Budget[];
  bills: MonthlyBill[];
  installments: Installment[];
  expectedIncome: ExpectedIncome[];
  receivables: Receivable[];
  goals: SavingsGoal[];
  debts: Debt[];
  dismissedAlertIds?: string[];
  monthlyIncomeFallbackCents?: number;
}

export function evaluateBillNotifications(
  bills: MonthlyBill[],
  accounts: VirtualAccount[],
  activeMonth: string,
  todayDay: number,
  dismissedIds: string[] = [],
): BillNotification[] {
  const alerts: BillNotification[] = [];

  for (const bill of bills) {
    if (!bill.isActive || bill.lastPaidMonth === activeMonth) continue;
    const acc = accounts.find((a) => a.id === bill.accountId);
    const daysDiff = bill.dueDay - todayDay;

    if (daysDiff < 0) {
      alerts.push({
        id: `bill-overdue-${bill.id}`,
        billId: bill.id,
        accountId: acc?.id,
        alertType: 'overdue',
        severity: 'critical',
        badge: `Overdue ${Math.abs(daysDiff)}d`,
        title: `${bill.name} · Past Due (Day ${bill.dueDay})`,
        message: `${bill.categoryName} bill scheduled from ${acc ? `${acc.institutionName} (•••• ${acc.last4})` : 'linked account'}. Settle promptly to avoid late charges.`,
        dueDay: bill.dueDay,
        amountCents: bill.amountCents,
        status: 'active',
      });
    } else if (daysDiff <= bill.remindDaysBefore) {
      const whenLabel =
        daysDiff === 0 ? 'Due Today' : daysDiff === 1 ? 'Due Tomorrow' : `Due in ${daysDiff}d`;
      alerts.push({
        id: `bill-soon-${bill.id}`,
        billId: bill.id,
        accountId: acc?.id,
        alertType: 'due_soon',
        severity: daysDiff <= 1 ? 'warning' : 'info',
        badge: whenLabel,
        title: `${bill.name} · Due Day ${bill.dueDay}`,
        message: `Assigned to ${acc ? `${acc.institutionName} (•••• ${acc.last4})` : 'linked account'} (${bill.remindDaysBefore}d lead alert).`,
        dueDay: bill.dueDay,
        amountCents: bill.amountCents,
        status: 'active',
      });
    }

    if (acc && acc.accountType !== 'credit' && acc.balanceCents < bill.amountCents) {
      alerts.push({
        id: `bill-shortfall-${bill.id}`,
        billId: bill.id,
        accountId: acc.id,
        alertType: 'funding_gap',
        severity: 'critical',
        badge: 'Funding Gap',
        title: `${acc.institutionName} (•••• ${acc.last4}) short for ${bill.name}`,
        message: `Available balance is lower than the scheduled bill due on Day ${bill.dueDay}. Transfer funds to stay covered.`,
        dueDay: bill.dueDay,
        amountCents: bill.amountCents - acc.balanceCents,
        isShortfall: true,
        status: 'active',
      });
    }
  }

  return alerts.filter((a) => !dismissedIds.includes(a.id));
}

export function buildCashflowForecast(
  bills: MonthlyBill[],
  installments: Installment[],
  expectedIncome: ExpectedIncome[],
  accounts: VirtualAccount[],
  activeMonth: string,
  startingLiquidCents: number,
): ForecastEvent[] {
  const raw: Omit<ForecastEvent, 'projectedBalanceCents'>[] = [];

  for (const bill of bills) {
    if (!bill.isActive || bill.lastPaidMonth === activeMonth) continue;
    const acc = accounts.find((a) => a.id === bill.accountId) ?? accounts[0];
    raw.push({
      id: `fc-bill-${bill.id}`,
      kind: 'bill',
      name: bill.name,
      dueDay: bill.dueDay,
      deltaCents: -bill.amountCents,
      accountId: acc?.id ?? bill.accountId,
      accountName: acc?.institutionName ?? 'Account',
      bankKey: acc?.bankKey ?? 'cash',
      meta: `${bill.categoryName} · Bill`,
    });
  }

  for (const inst of installments) {
    if (inst.lastPaidMonth === activeMonth || inst.paidMonths >= inst.totalMonths) continue;
    const acc = accounts.find((a) => a.id === inst.accountId) ?? accounts[0];
    raw.push({
      id: `fc-inst-${inst.id}`,
      kind: 'installment',
      name: inst.name,
      dueDay: inst.dueDay,
      deltaCents: -inst.monthlyCents,
      accountId: acc?.id ?? inst.accountId,
      accountName: acc?.institutionName ?? 'Account',
      bankKey: acc?.bankKey ?? 'cash',
      meta: `Installment ${inst.paidMonths + 1}/${inst.totalMonths}`,
    });
  }

  for (const inc of expectedIncome) {
    const acc = accounts.find((a) => a.id === inc.accountId) ?? accounts[0];
    raw.push({
      id: `fc-inc-${inc.id}`,
      kind: 'income',
      name: inc.name,
      dueDay: inc.dueDay,
      deltaCents: inc.amountCents,
      accountId: acc?.id ?? inc.accountId,
      accountName: acc?.institutionName ?? 'Account',
      bankKey: acc?.bankKey ?? 'cash',
      meta: 'Expected Payroll',
    });
  }

  raw.sort((a, b) => a.dueDay - b.dueDay);

  let running = startingLiquidCents;
  return raw.map((ev) => {
    running += ev.deltaCents;
    return { ...ev, projectedBalanceCents: running };
  });
}

function getTrailingMonths(activeMonth: string, count = 4): { month: string; label: string }[] {
  const [yStr, mStr] = activeMonth.split('-');
  const year = Number.parseInt(yStr, 10);
  const monthIdx = Number.parseInt(mStr, 10) - 1;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const result: { month: string; label: string }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year, monthIdx - i, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = i === 0 ? `${names[d.getUTCMonth()]}*` : names[d.getUTCMonth()];
    result.push({ month: ym, label });
  }
  return result;
}

export function computeFinancialSnapshot(input: SnapshotInput): FinancialSnapshot {
  const {
    month,
    dayOfMonth,
    daysInMonth,
    accounts,
    transactions,
    budgets,
    bills,
    installments,
    expectedIncome,
    receivables,
    goals,
    debts,
    dismissedAlertIds = [],
  } = input;

  const activeAccountIds = new Set(accounts.map((a) => a.id));
  const belongsToActiveAccount = (accountId?: string) =>
    activeAccountIds.size > 0 && (!accountId || activeAccountIds.has(accountId));

  const activeTransactions = transactions.filter(
    (t) => !t.archivedAt && belongsToActiveAccount(t.accountId),
  );
  const activeBills = bills.filter((b) => belongsToActiveAccount(b.accountId));
  const activeInstallments = installments.filter((i) => belongsToActiveAccount(i.accountId));
  const activeExpectedIncome = expectedIncome.filter((inc) => belongsToActiveAccount(inc.accountId));

  const monthTx = activeTransactions.filter((t) => t.occurredOn.startsWith(month));

  let incomeCents = 0;
  let expenseCents = 0;
  let needsSpendCents = 0;
  let wantsSpendCents = 0;
  const spendByCategoryId = new Map<string, number>();

  for (const t of monthTx) {
    if (t.type === 'income') {
      incomeCents += t.amountCents;
    } else {
      expenseCents += t.amountCents;
      if (t.bucket === 'needs') needsSpendCents += t.amountCents;
      else wantsSpendCents += t.amountCents;
      spendByCategoryId.set(
        t.categoryId,
        (spendByCategoryId.get(t.categoryId) ?? 0) + t.amountCents,
      );
    }
  }

  const netCashFlowCents = incomeCents - expenseCents;
  const savingsRatePct =
    incomeCents > 0 ? Math.round(((incomeCents - expenseCents) / incomeCents) * 100) : 0;

  const liquidCashCents = accounts
    .filter((a) => a.accountType !== 'credit')
    .reduce((sum, a) => sum + a.balanceCents, 0);

  const cardDebtCents = accounts
    .filter((a) => a.accountType === 'credit')
    .reduce((sum, a) => sum + Math.abs(Math.min(0, a.balanceCents)), 0);

  const unpaidBillsCents = activeBills
    .filter((b) => b.isActive && b.lastPaidMonth !== month)
    .reduce((sum, b) => sum + b.amountCents, 0);

  const unpaidInstallmentsCents = activeInstallments
    .filter((i) => i.lastPaidMonth !== month && i.paidMonths < i.totalMonths)
    .reduce((sum, i) => sum + i.monthlyCents, 0);

  const owedToMeCents = receivables
    .filter((r) => !r.collected)
    .reduce((sum, r) => sum + r.amountCents, 0);

  const monthBudgets = budgets.filter((b) => b.month === month);
  const totalBudgetCents = monthBudgets.reduce((sum, b) => sum + b.limitCents, 0);
  const remainingBudgetCents = Math.max(0, totalBudgetCents - expenseCents);

  const plannedSavingsCents = goals.reduce((sum, g) => sum + g.monthlyContributionCents, 0);
  const minDebtCents = debts.reduce((sum, d) => sum + d.minPaymentCents, 0);

  const safeToSpendCents = Math.max(
    0,
    liquidCashCents -
      unpaidBillsCents -
      unpaidInstallmentsCents -
      plannedSavingsCents -
      minDebtCents,
  );
  const daysRemainingInMonth = Math.max(1, daysInMonth - dayOfMonth + 1);
  const dailySafeToSpendCents =
    safeToSpendCents > 0 ? safeToSpendCents / daysRemainingInMonth : 0;

  const paceRatio = Math.max(1, dayOfMonth) / Math.max(1, daysInMonth);
  const budgetStatus: CategoryBudgetStatus[] = monthBudgets.map((b) => {
    const spentCents = spendByCategoryId.get(b.categoryId) ?? 0;
    const pct = b.limitCents > 0 ? spentCents / b.limitCents : 0;
    const projectedCents = Math.round(spentCents / paceRatio);
    let status: CategoryBudgetStatus['status'] = 'healthy';
    if (spentCents > b.limitCents) {
      status = 'over';
    } else if (b.categoryName !== 'Housing' && pct > paceRatio + 0.15) {
      status = 'pacing_high';
    }
    return {
      budgetId: b.id,
      categoryId: b.categoryId,
      categoryName: b.categoryName,
      bucket: b.bucket,
      limitCents: b.limitCents,
      spentCents,
      pct,
      projectedCents,
      status,
    };
  });

  const needsBudgetCents = monthBudgets
    .filter((b) => b.bucket === 'needs')
    .reduce((sum, b) => sum + b.limitCents, 0);
  const essentialMonthlyCents =
    needsBudgetCents > 0 ? needsBudgetCents : needsSpendCents + unpaidBillsCents;

  const efGoal = goals.find((g) => g.goalType === 'emergency');
  const emergencyCurrentCents = efGoal?.currentCents ?? 0;
  const emergencyTargetCents = efGoal?.targetCents ?? essentialMonthlyCents * 6;
  const emergencyRunwayMonths =
    essentialMonthlyCents > 0 ? emergencyCurrentCents / essentialMonthlyCents : 0;

  const alerts = evaluateBillNotifications(activeBills, accounts, month, dayOfMonth, dismissedAlertIds);
  const timeline = buildCashflowForecast(
    activeBills,
    activeInstallments,
    activeExpectedIncome,
    accounts,
    month,
    liquidCashCents,
  );
  const endOfMonthProjectedCents =
    timeline.length > 0 ? timeline[timeline.length - 1].projectedBalanceCents : liquidCashCents;

  const trailing = getTrailingMonths(month, 4);
  const monthlyHistory = trailing.map((m) => {
    let inc = 0;
    let exp = 0;
    for (const t of activeTransactions) {
      if (t.occurredOn.startsWith(m.month)) {
        if (t.type === 'income') inc += t.amountCents;
        else exp += t.amountCents;
      }
    }
    return { month: m.month, label: m.label, incomeCents: inc, expenseCents: exp };
  });

  return {
    month,
    dayOfMonth,
    daysInMonth,
    paceRatio,
    incomeCents,
    expenseCents,
    netCashFlowCents,
    savingsRatePct,
    liquidCashCents,
    cardDebtCents,
    unpaidBillsCents,
    unpaidInstallmentsCents,
    owedToMeCents,
    totalBudgetCents,
    remainingBudgetCents,
    plannedSavingsCents,
    minDebtCents,
    safeToSpendCents,
    daysRemainingInMonth,
    dailySafeToSpendCents,
    essentialMonthlyCents,
    emergencyCurrentCents,
    emergencyTargetCents,
    emergencyRunwayMonths,
    needsSpendCents,
    wantsSpendCents,
    budgetStatus,
    alerts,
    timeline,
    endOfMonthProjectedCents,
    monthlyHistory,
  };
}

export function normalizeMerchantKey(merchant: string): string {
  return merchant
    .toLowerCase()
    .replace(/#\d+/g, '')
    .replace(/\b(premium|duo|plan|subscription|bill payment|payment)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function detectRecurringCharges(transactions: Transaction[]): RecurringCharge[] {
  const expenses = transactions.filter((t) => t.type === 'expense');
  const grouped = new Map<string, Transaction[]>();

  for (const tx of expenses) {
    const key = normalizeMerchantKey(tx.merchant);
    if (!key) continue;
    const list = grouped.get(key) ?? [];
    list.push(tx);
    grouped.set(key, list);
  }

  const results: RecurringCharge[] = [];
  for (const [merchantKey, list] of grouped.entries()) {
    const sorted = [...list].sort((a, b) => a.occurredOn.localeCompare(b.occurredOn));
    const hasRecurringFlag = sorted.some((t) => t.isRecurring);
    if (sorted.length < 2 && !hasRecurringFlag) continue;

    const latest = sorted[sorted.length - 1];
    const previous = sorted.length >= 2 ? sorted[sorted.length - 2] : undefined;
    const priceChangeCents = previous ? latest.amountCents - previous.amountCents : 0;

    results.push({
      merchantKey,
      merchantDisplay: latest.merchant,
      categoryName: latest.categoryName,
      latestAmountCents: latest.amountCents,
      previousAmountCents: previous?.amountCents,
      priceChangeCents,
      annualizedCents: latest.amountCents * 12,
      occurrences: sorted.length,
      lastOccurredOn: latest.occurredOn,
    });
  }

  return results.sort((a, b) => b.latestAmountCents - a.latestAmountCents);
}

export function evaluateAffordability(
  snapshot: FinancialSnapshot,
  purchaseCents: number,
  label = 'Purchase',
): AffordabilityResult {
  const reservedCommitmentsCents = snapshot.unpaidBillsCents + snapshot.unpaidInstallmentsCents;
  const remainingBufferCents = snapshot.safeToSpendCents - purchaseCents;
  const projectedEndOfMonthAfterCents = snapshot.endOfMonthProjectedCents - purchaseCents;

  let verdict: AffordabilityResult['verdict'] = 'not_recommended';
  if (remainingBufferCents >= 20000) {
    verdict = 'comfortable';
  } else if (remainingBufferCents >= 0) {
    verdict = 'stretch';
  }

  const runwayMonthsBefore = snapshot.emergencyRunwayMonths;
  const newReserveCents = Math.max(0, snapshot.emergencyCurrentCents - purchaseCents);
  const runwayMonthsIfFromReserve =
    snapshot.essentialMonthlyCents > 0 ? newReserveCents / snapshot.essentialMonthlyCents : 0;

  return {
    purchaseCents,
    label,
    verdict,
    safeToSpendBeforeCents: snapshot.safeToSpendCents,
    remainingBufferCents,
    projectedEndOfMonthAfterCents,
    reservedCommitmentsCents,
    runwayMonthsBefore,
    runwayMonthsIfFromReserve,
  };
}

export function simulateDebtPayoff(
  debts: Debt[],
  extraMonthlyCents: number,
  strategy: DebtStrategy,
): DebtPayoffResult {
  const priorityOrder = [...debts].sort((a, b) =>
    strategy === 'avalanche' ? b.aprBps - a.aprBps : a.balanceCents - b.balanceCents,
  );

  const working = priorityOrder.map((d) => ({
    id: d.id,
    balance: Math.max(0, d.balanceCents),
    aprBps: d.aprBps,
    min: d.minPaymentCents,
  }));

  let month = 0;
  let totalInterestCents = 0;
  const series: DebtPayoffPoint[] = [
    {
      month: 0,
      totalBalanceCents: working.reduce((s, d) => s + d.balance, 0),
    },
  ];

  while (working.some((d) => d.balance > 0) && month < 360) {
    month += 1;

    // Accrue monthly interest
    for (const d of working) {
      if (d.balance <= 0) continue;
      const monthlyInterest = Math.round((d.balance * (d.aprBps / 10000)) / 12);
      d.balance += monthlyInterest;
      totalInterestCents += monthlyInterest;
    }

    // Pay minimum obligations + collect freed minimums from paid-off accounts
    let extraPool = Math.max(0, extraMonthlyCents);
    for (const d of working) {
      if (d.balance <= 0) {
        extraPool += d.min;
        continue;
      }
      const pay = Math.min(d.balance, d.min);
      d.balance -= pay;
      if (pay < d.min) {
        extraPool += d.min - pay;
      }
    }

    // Apply extra pool in strategy order
    for (const d of working) {
      if (extraPool <= 0) break;
      if (d.balance <= 0) continue;
      const applied = Math.min(d.balance, extraPool);
      d.balance -= applied;
      extraPool -= applied;
    }

    series.push({
      month,
      totalBalanceCents: working.reduce((s, d) => s + d.balance, 0),
    });
  }

  return {
    strategy,
    months: month,
    totalInterestCents,
    series,
    priorityOrder,
  };
}

export function generateDeterministicInsights(
  snapshot: FinancialSnapshot,
  recurring: RecurringCharge[],
  debts: Debt[],
): SpendingInsight[] {
  const insights: SpendingInsight[] = [];

  // 1. Account coverage / funding gap alerts
  const gapAlerts = snapshot.alerts.filter((a) => a.alertType === 'funding_gap');
  if (gapAlerts.length > 0) {
    const first = gapAlerts[0];
    insights.push({
      id: `ins-${first.id}`,
      insightType: 'coverage',
      severity: 'critical',
      title: first.title,
      summary: `${first.message} Shortfall amount is ${(first.amountCents / 100).toFixed(2)} USD base.`,
      impactCents: first.amountCents,
      status: 'active',
      fingerprint: `gap:${first.billId}`,
      suggestedPrompt: 'Check my upcoming bill deadlines and bank balances.',
    });
  }

  // 2. Overspending / high pace categories
  const highCats = snapshot.budgetStatus
    .filter((b) => b.status === 'over' || b.status === 'pacing_high')
    .sort((a, b) => b.projectedCents - b.limitCents - (a.projectedCents - a.limitCents));

  if (highCats.length > 0) {
    const top = highCats[0];
    const overrun = Math.max(0, top.projectedCents - top.limitCents);
    insights.push({
      id: `ins-pace-${top.categoryId}`,
      insightType: 'overspend',
      severity: 'warning',
      title: `${top.categoryName} pacing ${Math.round(top.pct * 100)}% of monthly cap`,
      summary: `Spent ${(top.spentCents / 100).toFixed(2)} by Day ${snapshot.dayOfMonth} of ${snapshot.daysInMonth}. Linear run-rate projects a ${(overrun / 100).toFixed(2)} overrun if pace continues.`,
      impactCents: overrun > 0 ? overrun : top.spentCents,
      status: 'active',
      fingerprint: `pace:${top.categoryId}:${snapshot.month}`,
      suggestedPrompt: `How should I adjust my ${top.categoryName} spending for the rest of the month?`,
    });
  }

  // 3. Recurring subscription price hikes
  const hikes = recurring.filter((r) => r.priceChangeCents > 0);
  if (hikes.length > 0) {
    const h = hikes[0];
    insights.push({
      id: `ins-hike-${h.merchantKey}`,
      insightType: 'recurring',
      severity: 'info',
      title: `${h.merchantDisplay} increased by ${(h.priceChangeCents / 100).toFixed(2)}/mo`,
      summary: `Recurring charge rose from ${((h.previousAmountCents ?? 0) / 100).toFixed(2)} to ${(h.latestAmountCents / 100).toFixed(2)}/mo (${(h.annualizedCents / 100).toFixed(2)}/yr annualized).`,
      impactCents: h.priceChangeCents * 12,
      status: 'active',
      fingerprint: `hike:${h.merchantKey}`,
      suggestedPrompt: 'Audit my recurring subscriptions and show what I can save.',
    });
  }

  // 4. Debt Avalanche opportunity
  if (debts.length > 0) {
    const minOnly = simulateDebtPayoff(debts, 0, 'avalanche');
    const boosted = simulateDebtPayoff(debts, 25000, 'avalanche');
    const saved = Math.max(0, minOnly.totalInterestCents - boosted.totalInterestCents);
    if (saved > 0) {
      const topDebt = boosted.priorityOrder[0];
      insights.push({
        id: 'ins-debt-avalanche',
        insightType: 'opportunity',
        severity: 'positive',
        title: `Avalanche saves ${(saved / 100).toFixed(0)} in ${topDebt.name} interest`,
        summary: `With ${snapshot.emergencyRunwayMonths.toFixed(1)} months of reserve funded, directing 250/mo surplus to ${(topDebt.aprBps / 100).toFixed(2)}% APR debt cuts ${minOnly.months - boosted.months} months off payoff.`,
        impactCents: saved,
        status: 'active',
        fingerprint: 'debt:avalanche:250',
        suggestedPrompt: 'Compare Avalanche vs. Snowball debt payoff for my balances.',
      });
    }
  }

  // 5. Pending receivables opportunity
  if (snapshot.owedToMeCents > 0) {
    insights.push({
      id: 'ins-receivables',
      insightType: 'opportunity',
      severity: 'positive',
      title: `${(snapshot.owedToMeCents / 100).toFixed(0)} in pending IOUs owed to you`,
      summary: `Collecting open reimbursements boosts your Primary Checking buffer and covers upcoming bills without dipping into savings.`,
      impactCents: snapshot.owedToMeCents,
      status: 'active',
      fingerprint: `iou:${snapshot.owedToMeCents}`,
      suggestedPrompt: 'How much do people owe me right now?',
    });
  }

  return insights;
}

export function buildActionPlan(
  planType: ActionPlan['planType'],
  snapshot: FinancialSnapshot,
  debts: Debt[],
): ActionPlan {
  if (planType === 'budget_builder') {
    const proposedBudgets = snapshot.budgetStatus.map((b) => {
      const limitCents =
        b.status === 'over' || b.status === 'pacing_high'
          ? Math.max(5000, Math.round((b.limitCents * 0.88) / 500) * 500)
          : b.limitCents;
      return {
        categoryId: b.categoryId,
        categoryName: b.categoryName,
        limitCents,
      };
    });

    const totalSavingsCents = snapshot.budgetStatus.reduce((acc, b, idx) => {
      const diff = b.limitCents - (proposedBudgets[idx]?.limitCents ?? b.limitCents);
      return acc + Math.max(0, diff);
    }, 0);

    return {
      id: `plan-budget-${snapshot.month}`,
      planType: 'budget_builder',
      title: 'Monthly Cashflow Discipline Plan',
      subtitle: `Reclaims ${(totalSavingsCents / 100).toFixed(2)}/mo from fast-pacing discretionary categories without cutting essentials.`,
      proposedBudgets,
      steps: [
        {
          id: 'step-b1',
          text: 'Trim high-pace discretionary categories using the proposed budget caps below',
          done: false,
        },
        {
          id: 'step-b2',
          text: 'Cover any low-balance wallet funding gaps before upcoming bill due dates',
          done: snapshot.alerts.filter((a) => a.alertType === 'funding_gap').length === 0,
        },
        {
          id: 'step-b3',
          text: 'Automate monthly emergency reserve contribution on payday',
          done: snapshot.emergencyRunwayMonths >= 3,
        },
      ],
      status: 'active',
    };
  }

  if (planType === 'emergency_fund') {
    const threeMonth = snapshot.essentialMonthlyCents * 3;
    const sixMonth = snapshot.essentialMonthlyCents * 6;
    const remainingSix = Math.max(0, sixMonth - snapshot.emergencyCurrentCents);
    return {
      id: 'plan-ef-roadmap',
      planType: 'emergency_fund',
      title: '6-Month Safety Cushion Roadmap',
      subtitle: `Currently ${snapshot.emergencyRunwayMonths.toFixed(1)} months covered against ${(snapshot.essentialMonthlyCents / 100).toFixed(0)}/mo essential expenses.`,
      steps: [
        {
          id: 'step-ef1',
          text: `Milestone 1: 1-month baseline (${((snapshot.essentialMonthlyCents) / 100).toFixed(0)})`,
          done: snapshot.emergencyCurrentCents >= snapshot.essentialMonthlyCents,
        },
        {
          id: 'step-ef2',
          text: `Milestone 2: 3-month cushion (${(threeMonth / 100).toFixed(0)})`,
          done: snapshot.emergencyCurrentCents >= threeMonth,
        },
        {
          id: 'step-ef3',
          text: `Milestone 3: 6-month cushion (${(sixMonth / 100).toFixed(0)}) · ${(remainingSix / 100).toFixed(0)} remaining`,
          done: remainingSix === 0,
        },
      ],
      status: 'active',
    };
  }

  const av = simulateDebtPayoff(debts, 25000, 'avalanche');
  const minOnly = simulateDebtPayoff(debts, 0, 'avalanche');
  const saved = Math.max(0, minOnly.totalInterestCents - av.totalInterestCents);
  return {
    id: 'plan-debt-roadmap',
    planType: 'debt_payoff',
    title: 'Avalanche Debt Elimination Plan',
    subtitle: `Directing extra principal to highest-APR balances saves ${(saved / 100).toFixed(0)} in interest and clears debt in ${av.months} months.`,
    steps: av.priorityOrder.map((d, idx) => ({
      id: `step-debt-${d.id}`,
      text: `Priority ${idx + 1}: Target ${d.name} (${(d.aprBps / 100).toFixed(2)}% APR, ${(d.balanceCents / 100).toFixed(0)} balance)`,
      done: d.balanceCents === 0,
    })),
    status: 'active',
  };
}
