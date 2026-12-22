import { formatMoney } from './currency';
import { evaluateAffordability, simulateDebtPayoff } from './financeEngine';
import type {
  BankKey,
  CoachCitation,
  CurrencyCode,
  Debt,
  FinancialSnapshot,
  Installment,
  MonthlyBill,
  Receivable,
  RecurringCharge,
  SavingsGoal,
  Transaction,
  UserProfile,
  VirtualAccount,
} from './types';

export interface CoachReply {
  content: string;
  citations: CoachCitation[];
  modelUsed: string;
}

export interface CoachAccountContext {
  accounts: VirtualAccount[];
  transactions: Transaction[];
  bills: MonthlyBill[];
  goals: SavingsGoal[];
  installments: Installment[];
  profile: UserProfile;
}

const BANK_QUERY_PATTERNS: { key: BankKey; label: string; re: RegExp }[] = [
  { key: 'maribank', label: 'MariBank', re: /\b(maribank|seabank)\b/i },
  { key: 'gotyme', label: 'GoTyme', re: /\bgotyme\b/i },
  { key: 'unionbank', label: 'UnionBank', re: /\bunion\s*bank\b/i },
  { key: 'metrobank', label: 'Metrobank', re: /\bmetro\s*bank\b/i },
  { key: 'gcash', label: 'GCash', re: /\bgcash\b/i },
  { key: 'maya', label: 'Maya', re: /\b(paymaya|maya)\b/i },
  { key: 'bpi', label: 'BPI', re: /\bbpi\b/i },
  { key: 'bdo', label: 'BDO', re: /\bbdo\b/i },
  { key: 'chase', label: 'Chase', re: /\bchase\b/i },
  { key: 'cash', label: 'Cash', re: /\bcash\b/i },
];

const ACCOUNT_SCOPE_PATTERN =
  /\b(verdant|account|accounts|card|cards|bank|banks|wallet|balance|balances|money|cash|income|salary|expense|expenses|spent|spend|spending|transaction|transactions|ledger|budget|budgets|bill|bills|due|deadline|forecast|afford|buy|purchase|cost|save|saving|savings|goal|goals|debt|debts|loan|loans|interest|apr|installment|installments|owe|owed|iou|receivable|lend|lent|subscription|subscriptions|recurring|leak|runway|emergency|summary|overview|report|status|theme|dark|light|currency|php|usd|peso|pesos|dollar|dollars|gcash|maya|bpi|bdo|maribank|seabank|gotyme|unionbank|metrobank|chase|transfer|deposit|add|deduct|set|help|what can you do|commands|how are|how am i|hello|hi|hey)\b/i;

export function extractPurchaseCentsFromQuery(prompt: string, currency: CurrencyCode): number | null {
  const match = /[$₱€£]?\s?(\d{2,7}(?:,\d{3})*(?:\.\d{1,2})?)/.exec(prompt);
  if (!match) return null;
  const raw = Number.parseFloat(match[1].replace(/,/g, ''));
  if (!Number.isFinite(raw) || raw <= 0) return null;

  const hasExplicitPhp = prompt.includes('₱') || /\b(php|pesos?)\b/i.test(prompt);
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
  accountData?: CoachAccountContext,
): CoachReply {
  const lower = prompt.toLowerCase().trim();
  const fmt = (cents: number, compact = false) => formatMoney(cents, currency, { compact });

  // 0. Help / capabilities
  if (/\b(help|what can you do|commands|how do i use|capabilities)\b/i.test(lower)) {
    return {
      content:
        '**What I can do inside your Verdant account:**\n\n' +
        '**Take actions:**\n' +
        '- *"Add 1,500 pesos on my GCash"*\n' +
        '- *"Deduct 250 pesos from my GCash for Coffee"*\n' +
        '- *"Transfer 1,000 pesos from BPI to GoTyme"*\n' +
        '- *"Set a 4,000 peso budget for Food"*\n' +
        '- *"Schedule 1,500 internet bill due day 15 on BPI"*\n' +
        '- *"Set my monthly income to 35,000 pesos"*\n' +
        '- *"Switch to dark mode"* or *"Change currency to PHP"*\n\n' +
        '**Answer account questions:**\n' +
        '- *"How much do I have on GCash?"*\n' +
        '- *"What did I spend on recently?"*\n' +
        '- *"Check my upcoming bill deadlines"*\n' +
        '- *"Can I afford a 2,500 peso purchase?"*',
      citations: [
        { label: 'Liquid Cash', cents: snapshot.liquidCashCents },
        { label: 'Active Alerts', raw: `${snapshot.alerts.length}` },
      ],
      modelUsed: 'Verdant Account Assistant',
    };
  }

  // Off-topic guardrail: keep assistant strictly scoped to the user's Verdant account
  if (!ACCOUNT_SCOPE_PATTERN.test(lower)) {
    return {
      content:
        'I only answer questions and run actions inside your Verdant account.\n\n' +
        'Try asking *"How much is on my GCash?"*, *"Check my upcoming bills"*, or say *"Add 1,500 pesos on my GCash"*.',
      citations: [],
      modelUsed: 'Verdant Account Assistant',
    };
  }

  // 1. Receivables / Money owed to you
  if (/\b(owe|owed|iou|receivable|lend|lent)\b/.test(lower)) {
    const open = receivables.filter((r) => !r.collected);
    const content =
      open.length > 0
        ? `**Pending Receivables Summary**\n\nPeople currently owe you **${fmt(snapshot.owedToMeCents)}** across ${open.length} open item(s): ${open
            .map((r) => `**${r.person}** (${fmt(r.amountCents)} · ${r.note})`)
            .join('; ')}. Collecting these adds directly to your liquid bank balance.`
        : 'All recorded IOUs and receivables have been collected. Nobody owes you anything right now.';

    return {
      content,
      citations: [
        { label: 'Pending Receivables', cents: snapshot.owedToMeCents },
        { label: 'Open Items', raw: `${open.length}` },
      ],
      modelUsed: 'Verdant Account Assistant',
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
      modelUsed: 'Verdant Account Assistant',
    };
  }

  // 3. Specific account or list of accounts lookup
  if (accountData) {
    const matchedBank = BANK_QUERY_PATTERNS.find((b) => b.re.test(lower));
    const asksAccountLookup = /\b(how much|balance|list|show|what are my|cards|accounts|have on|have in)\b/i.test(lower);
    const asksBillOrForecast = /\b(bill|bills|deadline|deadlines|due|coverage|forecast|shortfall|gap)\b/i.test(lower);

    if (matchedBank && asksAccountLookup && !asksBillOrForecast) {
      const matching = accountData.accounts.filter((a) => a.bankKey === matchedBank.key);
      if (matching.length === 0) {
        return {
          content: `You do not have a **${matchedBank.label}** account added yet. Say *"Add 1,500 pesos on my ${matchedBank.label}"* and I will create it for you.`,
          citations: [{ label: 'Liquid Cash Today', cents: snapshot.liquidCashCents }],
          modelUsed: 'Verdant Account Assistant',
        };
      }
      const total = matching.reduce((s, a) => s + a.balanceCents, 0);
      const lines = matching.map(
        (a) => `- **${a.accountName}** (•••• ${a.last4}): **${fmt(a.balanceCents)}**`,
      );
      return {
        content: `**${matchedBank.label} Balance**\n\n${lines.join('\n')}\n\nTotal across ${matching.length} ${matchedBank.label} account(s): **${fmt(total)}**.`,
        citations: [
          { label: `${matchedBank.label} Balance`, cents: total },
          { label: 'Total Liquid Cash', cents: snapshot.liquidCashCents },
        ],
        modelUsed: 'Verdant Account Assistant',
      };
    }

    if (/\b(my accounts|my cards|all accounts|list accounts|list cards)\b/i.test(lower) && !asksBillOrForecast) {
      if (accountData.accounts.length === 0) {
        return {
          content:
            'You have no bank or e-wallet accounts yet. Say *"Add 1,500 pesos on my GCash"* or tap **Connect Bank** on Overview to get started.',
          citations: [],
          modelUsed: 'Verdant Account Assistant',
        };
      }
      const lines = accountData.accounts.map(
        (a) => `- **${a.institutionName}** (${a.accountName} · •••• ${a.last4}): **${fmt(a.balanceCents)}**`,
      );
      return {
        content: `**Your Accounts (${accountData.accounts.length})**\n\n${lines.join('\n')}\n\nTotal Liquid Cash: **${fmt(snapshot.liquidCashCents)}**.`,
        citations: [{ label: 'Total Liquid Cash', cents: snapshot.liquidCashCents }],
        modelUsed: 'Verdant Account Assistant',
      };
    }
  }

  // 4. Transactions / recent activity / biggest expense
  if (
    accountData &&
    /\b(recent|transactions|ledger|biggest expense|largest expense|what did i spend|how much did i spend|total income|my income)\b/i.test(lower)
  ) {
    if (accountData.transactions.length === 0) {
      return {
        content:
          'You have no transactions logged yet. Try saying *"Spent 150 pesos on Coffee via GCash"* or *"Add 1,500 pesos on my GCash"*.',
        citations: [
          { label: 'Monthly Income', cents: snapshot.incomeCents },
          { label: 'Monthly Expenses', cents: snapshot.expenseCents },
        ],
        modelUsed: 'Verdant Account Assistant',
      };
    }

    const expenses = accountData.transactions.filter((t) => t.type === 'expense');
    const biggest = [...expenses].sort((a, b) => b.amountCents - a.amountCents)[0];
    const recent = accountData.transactions.slice(0, 5);
    const lines = recent.map(
      (t) => `- **${t.merchant}** (${t.categoryName} · ${t.occurredOn}): **${t.type === 'income' ? fmt(t.amountCents, false) : fmt(-t.amountCents, false)}**`,
    );

    return {
      content:
        `**Account Activity Summary**\n\nIncome this month: **${fmt(snapshot.incomeCents)}** | Expenses: **${fmt(snapshot.expenseCents)}**` +
        (biggest ? ` | Biggest expense: **${biggest.merchant} (${fmt(biggest.amountCents)})**` : '') +
        `\n\n**Latest entries:**\n${lines.join('\n')}`,
      citations: [
        { label: 'Monthly Income', cents: snapshot.incomeCents },
        { label: 'Monthly Expenses', cents: snapshot.expenseCents },
        { label: 'Net Cash Flow', cents: snapshot.netCashFlowCents },
      ],
      modelUsed: 'Verdant Account Assistant',
    };
  }

  // 5. Goals & installments lookup
  if (accountData && /\b(goal|goals|installment|installments)\b/i.test(lower)) {
    const goalLines = accountData.goals.map(
      (g) => `- **${g.name}**: ${fmt(g.currentCents)} of ${fmt(g.targetCents)}`,
    );
    const instLines = accountData.installments.map(
      (i) => `- **${i.name}**: ${fmt(i.monthlyCents)}/mo (${i.paidMonths}/${i.totalMonths} paid, due day ${i.dueDay})`,
    );
    const content =
      goalLines.length === 0 && instLines.length === 0
        ? 'You have no savings goals or active installments added yet.'
        : `**Goals & Installments**\n\n` +
          (goalLines.length > 0 ? `**Goals:**\n${goalLines.join('\n')}\n\n` : '') +
          (instLines.length > 0 ? `**Installments:**\n${instLines.join('\n')}` : '');
    return {
      content: content.trim(),
      citations: [
        { label: 'Emergency Runway', raw: `${snapshot.emergencyRunwayMonths.toFixed(1)} months` },
        { label: 'Unpaid Installments', cents: snapshot.unpaidInstallmentsCents },
      ],
      modelUsed: 'Verdant Account Assistant',
    };
  }

  // 6. Bill deadlines / coverage / cashflow forecast
  if (/\b(bill|deadline|due|coverage|forecast|balance|bank|shortfall|gap)\b/.test(lower)) {
    const gap = snapshot.alerts.find((a) => a.alertType === 'funding_gap');
    const overdue = snapshot.alerts.find((a) => a.alertType === 'overdue');
    const commitments = snapshot.unpaidBillsCents + snapshot.unpaidInstallmentsCents;

    const actionLines: string[] = [];
    if (overdue) actionLines.push(`1. **Overdue:** ${overdue.title}.`);
    if (gap) actionLines.push(`${actionLines.length + 1}. **Funding Gap:** ${gap.title} (${fmt(gap.amountCents)} short).`);

    const content = `**Cashflow & Bill Coverage Briefing**\n\nAcross your accounts you hold **${fmt(snapshot.liquidCashCents)}** in liquid cash against **${fmt(commitments)}** in unpaid bills and installments, projecting **${fmt(snapshot.endOfMonthProjectedCents)}** by month-end.\n\n${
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
      modelUsed: 'Verdant Account Assistant',
    };
  }

  // 7. Debt payoff strategy / emergency fund tradeoff
  if (/\b(debt|avalanche|snowball|highest interest|smallest debt|interest|apr|card|loan|emergency)\b/.test(lower)) {
    const minOnly = simulateDebtPayoff(debts, 0, 'avalanche');
    const av250 = simulateDebtPayoff(debts, 25000, 'avalanche');
    const sn250 = simulateDebtPayoff(debts, 25000, 'snowball');
    const topDebt = av250.priorityOrder[0];
    const saved = Math.max(0, minOnly.totalInterestCents - av250.totalInterestCents);

    const content = `**Debt Strategy Comparison**\n\nBecause your Emergency Reserve stands at **${snapshot.emergencyRunwayMonths.toFixed(1)} months**, putting extra surplus toward **${topDebt ? `${topDebt.name} (${(topDebt.aprBps / 100).toFixed(2)}% APR)` : 'your highest-APR debt'}** delivers the highest guaranteed return.\n\nAdding **${fmt(25000)}/mo** via **Highest Interest** clears all balances in **${av250.months} months** and saves **${fmt(saved)}** in interest compared to minimums only (versus **${sn250.months} months** with Smallest Debt).`;

    return {
      content,
      citations: [
        { label: 'Emergency Runway', raw: `${snapshot.emergencyRunwayMonths.toFixed(1)} months` },
        { label: 'Highest Interest Saved', cents: saved },
        { label: 'Highest Interest Term', raw: `${av250.months} months` },
        { label: 'Smallest Debt Term', raw: `${sn250.months} months` },
      ],
      modelUsed: 'Verdant Account Assistant',
    };
  }

  // 8. Spending leaks, budgets, or subscriptions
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
        : 'No budgets are set yet. Say *"Set a 3,000 peso budget for Food"* to add one.'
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
      modelUsed: 'Verdant Account Assistant',
    };
  }

  // 9. Greeting / general account summary
  return {
    content: `**Account Summary**\n\nLiquid Cash: **${fmt(snapshot.liquidCashCents)}** | Safe to Spend: **${fmt(snapshot.safeToSpendCents)}** | Active bill alerts: **${snapshot.alerts.length}**.\n\nYou can ask about your account or give a command like *"Add 1,500 pesos on my GCash"*, *"Transfer 500 from BPI to GoTyme"*, or *"Set a 3,000 budget for Food"*.`,
    citations: [
      { label: 'Liquid Cash', cents: snapshot.liquidCashCents },
      { label: 'Safe to Spend', cents: snapshot.safeToSpendCents },
      { label: 'Projected Month-End Cash', cents: snapshot.endOfMonthProjectedCents },
      { label: 'Emergency Runway', raw: `${snapshot.emergencyRunwayMonths.toFixed(1)} months` },
    ],
    modelUsed: 'Verdant Account Assistant',
  };
}
