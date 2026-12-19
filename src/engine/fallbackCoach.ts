import { formatMoney } from './currency';
import { evaluateAffordability, simulateDebtPayoff } from './financeEngine';
import type {
  CoachCitation,
  CurrencyCode,
  Debt,
  FinancialSnapshot,
  Receivable,
  RecurringCharge,
} from './types';

export interface CoachReply {
  content: string;
  citations: CoachCitation[];
  modelUsed: string;
}

export function extractPurchaseCentsFromQuery(prompt: string, currency: CurrencyCode): number | null {
  const match = /[$₱€£]?\s?(\d{2,7}(?:,\d{3})*(?:\.\d{1,2})?)/.exec(prompt);
  if (!match) return null;
  const raw = Number.parseFloat(match[1].replace(/,/g, ''));
  if (!Number.isFinite(raw) || raw <= 0) return null;

  // If user is viewing PHP and typed a symbol-free or peso value, normalize back to USD base cents
  // so affordability compares apples-to-apples against base cents.
  const hasExplicitPhp = prompt.includes('₱') || /\bphp\b/i.test(prompt);
  if (hasExplicitPhp || (!prompt.includes('$') && currency === 'PHP')) {
    return Math.round((raw / 56) * 100);
  }
  return Math.round(raw * 100);
}

export function generateFallbackCoachReply(
  prompt: string,
  snapshot: FinancialSnapshot,
  debts: Debt[],
  receivables: Receivable[],
  recurring: RecurringCharge[],
  currency: CurrencyCode,
): CoachReply {
  const lower = prompt.toLowerCase();
  const fmt = (cents: number, compact = false) => formatMoney(cents, currency, { compact });

  // 1. Receivables / Money owed to you
  if (/\b(owe|owed|iou|receivable|lend|lent)\b/.test(lower)) {
    const open = receivables.filter((r) => !r.collected);
    const content =
      open.length > 0
        ? `**Pending Receivables Summary**\n\nPeople currently owe you **${fmt(snapshot.owedToMeCents)}** across ${open.length} open item(s): ${open
            .map((r) => `**${r.person}** (${fmt(r.amountCents)} — ${r.note})`)
            .join('; ')}. Collecting these adds directly to your liquid bank balance.`
        : 'All recorded IOUs and receivables have been collected — nobody owes you anything right now.';

    return {
      content,
      citations: [
        { label: 'Pending Receivables', cents: snapshot.owedToMeCents },
        { label: 'Open Items', raw: `${open.length}` },
      ],
      modelUsed: 'Deterministic Finance Engine',
    };
  }

  // 2. Affordability check
  const purchaseCents = extractPurchaseCentsFromQuery(prompt, currency);
  if (
    purchaseCents !== null &&
    /\b(afford|buy|purchase|flight|laptop|phone|spend|trip|cost)\b/.test(lower)
  ) {
    const check = evaluateAffordability(snapshot, purchaseCents, 'Evaluated Purchase');
    const verdictLabel =
      check.verdict === 'comfortable'
        ? 'Comfortable (Within Surplus)'
        : check.verdict === 'stretch'
          ? 'Stretch (Tight Margin)'
          : 'Not Recommended Right Now';

    const content = `**Affordability Verdict: ${verdictLabel}**\n\nAfter reserving **${fmt(check.reservedCommitmentsCents)}** for remaining monthly bills and installments, a **${fmt(check.purchaseCents)}** purchase leaves **${fmt(check.remainingBufferCents)}** in Safe-to-Spend buffer and **${fmt(check.projectedEndOfMonthAfterCents)}** projected by month-end.\n\nYour Emergency Reserve remains untouched at **${check.runwayMonthsBefore.toFixed(1)} months**. ${
      check.verdict === 'not_recommended'
        ? 'Consider splitting this across two paychecks or trimming high-pace categories first.'
        : 'Pay from liquid checking rather than revolving high-APR credit.'
    }`;

    return {
      content,
      citations: [
        { label: 'Evaluated Purchase', cents: check.purchaseCents },
        { label: 'Safe-to-Spend Before', cents: check.safeToSpendBeforeCents },
        { label: 'Buffer After Purchase', cents: check.remainingBufferCents },
        { label: 'Reserved Bills & Installments', cents: check.reservedCommitmentsCents },
      ],
      modelUsed: 'Deterministic Finance Engine',
    };
  }

  // 3. Bill deadlines / coverage / cashflow forecast
  if (/\b(bill|deadline|due|coverage|forecast|balance|bank|shortfall|gap)\b/.test(lower)) {
    const gap = snapshot.alerts.find((a) => a.alertType === 'funding_gap');
    const overdue = snapshot.alerts.find((a) => a.alertType === 'overdue');
    const commitments = snapshot.unpaidBillsCents + snapshot.unpaidInstallmentsCents;

    const actionLines: string[] = [];
    if (overdue) actionLines.push(`1. **Overdue:** ${overdue.title}.`);
    if (gap) actionLines.push(`${actionLines.length + 1}. **Funding Gap:** ${gap.title} (${fmt(gap.amountCents)} short).`);

    const content = `**Cashflow & Bill Coverage Briefing**\n\nAcross your mirrored accounts you hold **${fmt(snapshot.liquidCashCents)}** in liquid cash against **${fmt(commitments)}** in unpaid bills and installments, projecting **${fmt(snapshot.endOfMonthProjectedCents)}** by month-end.\n\n${
      actionLines.length > 0
        ? `**Immediate priorities:**\n${actionLines.join('\n')}`
        : 'All scheduled monthly bills are fully covered by their linked account balances.'
    }`;

    return {
      content,
      citations: [
        { label: 'Liquid Cash Today', cents: snapshot.liquidCashCents },
        { label: 'Unpaid Commitments', cents: commitments },
        { label: 'Projected Month-End Cash', cents: snapshot.endOfMonthProjectedCents },
        { label: 'Active Alerts', raw: `${snapshot.alerts.length}` },
      ],
      modelUsed: 'Deterministic Finance Engine',
    };
  }

  // 4. Debt payoff strategy / emergency fund tradeoff
  if (/\b(debt|avalanche|snowball|interest|apr|card|loan|emergency)\b/.test(lower)) {
    const minOnly = simulateDebtPayoff(debts, 0, 'avalanche');
    const av250 = simulateDebtPayoff(debts, 25000, 'avalanche');
    const sn250 = simulateDebtPayoff(debts, 25000, 'snowball');
    const topDebt = av250.priorityOrder[0];
    const saved = Math.max(0, minOnly.totalInterestCents - av250.totalInterestCents);

    const content = `**Debt Strategy Comparison**\n\nBecause your Emergency Reserve stands at **${snapshot.emergencyRunwayMonths.toFixed(1)} months**, putting extra surplus toward **${topDebt ? `${topDebt.name} (${(topDebt.aprBps / 100).toFixed(2)}% APR)` : 'your highest-APR debt'}** delivers the highest guaranteed return.\n\nAdding **${fmt(25000)}/mo** via **Debt Avalanche** clears all balances in **${av250.months} months** and saves **${fmt(saved)}** in interest compared to minimums only (versus **${sn250.months} months** with Snowball).`;

    return {
      content,
      citations: [
        { label: 'Emergency Runway', raw: `${snapshot.emergencyRunwayMonths.toFixed(1)} months` },
        { label: 'Avalanche Interest Saved', cents: saved },
        { label: 'Avalanche Term (+$250/mo)', raw: `${av250.months} months` },
        { label: 'Snowball Term (+$250/mo)', raw: `${sn250.months} months` },
      ],
      modelUsed: 'Deterministic Finance Engine',
    };
  }

  // 5. Spending leaks, budgets, or subscriptions
  if (/\b(leak|spend|budget|subscription|dining|save|cut|trim)\b/.test(lower)) {
    const fastCat =
      snapshot.budgetStatus.find((b) => b.status === 'over' || b.status === 'pacing_high') ??
      snapshot.budgetStatus[0];
    const totalSubMonthly = recurring
      .filter((r) => r.categoryName === 'Subscriptions')
      .reduce((s, r) => s + r.latestAmountCents, 0);
    const hike = recurring.find((r) => r.priceChangeCents > 0);

    const content = `**Spending & Subscription Audit**\n\n1. **Top Pace Watch:** ${
      fastCat
        ? `**${fastCat.categoryName}** is at **${fmt(fastCat.spentCents)}** (${Math.round(fastCat.pct * 100)}% of its ${fmt(fastCat.limitCents)} limit), projecting **${fmt(fastCat.projectedCents)}** by month-end.`
        : 'All tracked budget categories are pacing within limits.'
    }\n2. **Subscriptions:** Recurring plans total **${fmt(totalSubMonthly)}/mo** (${fmt(totalSubMonthly * 12)}/yr)${
      hike ? `, including a **+${fmt(hike.priceChangeCents)}/mo** hike on ${hike.merchantDisplay}` : ''
    }.`;

    return {
      content,
      citations: [
        ...(fastCat
          ? [
              { label: `${fastCat.categoryName} MTD`, cents: fastCat.spentCents },
              { label: `${fastCat.categoryName} Projected`, cents: fastCat.projectedCents },
            ]
          : []),
        { label: 'Monthly Subscriptions', cents: totalSubMonthly },
        { label: 'Safe to Spend', cents: snapshot.safeToSpendCents },
      ],
      modelUsed: 'Deterministic Finance Engine',
    };
  }

  // 6. General summary
  return {
    content: `**Financial Snapshot Summary**\n\nYou hold **${fmt(snapshot.liquidCashCents)}** in liquid cash across mirrored accounts, **${fmt(snapshot.safeToSpendCents)}** Safe-to-Spend after budgets and goals, and **${snapshot.alerts.length}** active bill alert(s). Try asking *"Can I afford a $650 flight?"*, *"Check my upcoming bill deadlines"*, or *"Where is my money leaking?"*.`,
    citations: [
      { label: 'Liquid Cash', cents: snapshot.liquidCashCents },
      { label: 'Safe to Spend', cents: snapshot.safeToSpendCents },
      { label: 'Projected Month-End Cash', cents: snapshot.endOfMonthProjectedCents },
      { label: 'Emergency Runway', raw: `${snapshot.emergencyRunwayMonths.toFixed(1)} months` },
    ],
    modelUsed: 'Deterministic Finance Engine',
  };
}
