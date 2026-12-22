export type CurrencyCode = 'USD' | 'PHP' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY' | 'SGD' | 'AED';

export type BankKey =
  | 'bpi'
  | 'bdo'
  | 'gcash'
  | 'maya'
  | 'maribank'
  | 'gotyme'
  | 'unionbank'
  | 'metrobank'
  | 'chase'
  | 'cash';

export type AccountType = 'checking' | 'savings' | 'ewallet' | 'credit' | 'cash';
export type CardNetwork = 'mastercard' | 'visa';
export type BucketType = 'needs' | 'wants' | 'savings' | 'income';
export type TransactionType = 'income' | 'expense';
export type BudgetStyle = '50_30_20' | 'custom';
export type CoachTone = 'balanced' | 'direct' | 'encouraging';
export type DebtStrategy = 'avalanche' | 'snowball';

export interface UserProfile {
  id: string;
  displayName: string;
  email?: string;
  currency: CurrencyCode;
  monthlyIncomeCents: number;
  budgetStyle: BudgetStyle;
  coachTone: CoachTone;
  onboardingCompleted: boolean;
  legalAcceptedAt?: string;
  legalVersion?: string;
}

export interface VirtualAccount {
  id: string;
  bankKey: BankKey;
  institutionName: string;
  accountName: string;
  accountType: AccountType;
  currency?: CurrencyCode;
  last4: string;
  expiry: string;
  network: CardNetwork;
  balanceCents: number;
  creditLimitCents?: number;
  dueDay?: number;
  apy?: string;
  lastSyncedAt: string;
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  bucket: BucketType;
  color: string;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  accountId: string;
  categoryId: string;
  categoryName: string;
  type: TransactionType;
  bucket: BucketType;
  amountCents: number;
  merchant: string;
  occurredOn: string; // YYYY-MM-DD
  isRecurring: boolean;
  source: 'manual' | 'csv' | 'quick_log' | 'bill_payment' | 'installment' | 'collection' | 'gmail';
  importHash?: string;
  status: 'Cleared' | 'Pending';
  note?: string;
  archivedAt?: string;
}

export interface MonthlyBill {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  amountCents: number;
  dueDay: number;
  accountId: string;
  remindDaysBefore: number;
  isActive: boolean;
  lastPaidMonth: string | null; // YYYY-MM
}

export interface BillNotification {
  id: string;
  billId: string;
  accountId?: string;
  alertType: 'overdue' | 'due_soon' | 'funding_gap';
  severity: 'critical' | 'warning' | 'info';
  badge: string;
  title: string;
  message: string;
  dueDay: number;
  amountCents: number;
  isShortfall?: boolean;
  status: 'active' | 'dismissed';
}

export interface ExpectedIncome {
  id: string;
  name: string;
  amountCents: number;
  dueDay: number;
  accountId: string;
}

export interface Installment {
  id: string;
  name: string;
  monthlyCents: number;
  paidMonths: number;
  totalMonths: number;
  dueDay: number;
  accountId: string;
  lastPaidMonth: string | null;
}

export interface Receivable {
  id: string;
  person: string;
  note: string;
  amountCents: number;
  dueLabel: string;
  collected: boolean;
}

export interface Budget {
  id: string;
  categoryId: string;
  categoryName: string;
  bucket: 'needs' | 'wants';
  month: string; // YYYY-MM
  limitCents: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  goalType: 'emergency' | 'travel' | 'purchase' | 'investment';
  targetCents: number;
  currentCents: number;
  monthlyContributionCents: number;
  targetDate: string;
}

export interface Debt {
  id: string;
  name: string;
  debtType: string;
  balanceCents: number;
  aprBps: number; // 2199 = 21.99% APR
  minPaymentCents: number;
  dueDay: number;
}

export interface ForecastEvent {
  id: string;
  kind: 'bill' | 'installment' | 'income';
  name: string;
  dueDay: number;
  deltaCents: number;
  accountId: string;
  accountName: string;
  bankKey: BankKey;
  meta: string;
  projectedBalanceCents: number;
}

export interface CategoryBudgetStatus {
  budgetId: string;
  categoryId: string;
  categoryName: string;
  bucket: 'needs' | 'wants';
  limitCents: number;
  spentCents: number;
  pct: number;
  projectedCents: number;
  status: 'healthy' | 'pacing_high' | 'over';
}

export interface FinancialSnapshot {
  month: string;
  dayOfMonth: number;
  daysInMonth: number;
  paceRatio: number;
  incomeCents: number;
  expenseCents: number;
  netCashFlowCents: number;
  savingsRatePct: number;
  liquidCashCents: number;
  cardDebtCents: number;
  unpaidBillsCents: number;
  unpaidInstallmentsCents: number;
  owedToMeCents: number;
  totalBudgetCents: number;
  remainingBudgetCents: number;
  plannedSavingsCents: number;
  minDebtCents: number;
  safeToSpendCents: number;
  daysRemainingInMonth: number;
  dailySafeToSpendCents: number;
  essentialMonthlyCents: number;
  emergencyCurrentCents: number;
  emergencyTargetCents: number;
  emergencyRunwayMonths: number;
  needsSpendCents: number;
  wantsSpendCents: number;
  budgetStatus: CategoryBudgetStatus[];
  alerts: BillNotification[];
  timeline: ForecastEvent[];
  endOfMonthProjectedCents: number;
  monthlyHistory: { month: string; label: string; incomeCents: number; expenseCents: number }[];
}

export interface RecurringCharge {
  merchantKey: string;
  merchantDisplay: string;
  categoryName: string;
  latestAmountCents: number;
  previousAmountCents?: number;
  priceChangeCents: number;
  annualizedCents: number;
  occurrences: number;
  lastOccurredOn: string;
}

export interface AffordabilityResult {
  purchaseCents: number;
  label: string;
  verdict: 'comfortable' | 'stretch' | 'not_recommended';
  safeToSpendBeforeCents: number;
  remainingBufferCents: number;
  projectedEndOfMonthAfterCents: number;
  reservedCommitmentsCents: number;
  runwayMonthsBefore: number;
  runwayMonthsIfFromReserve: number;
}

export interface DebtPayoffPoint {
  month: number;
  totalBalanceCents: number;
}

export interface DebtPayoffResult {
  strategy: DebtStrategy;
  months: number;
  totalInterestCents: number;
  series: DebtPayoffPoint[];
  priorityOrder: Debt[];
}

export interface SpendingInsight {
  id: string;
  insightType: 'overspend' | 'coverage' | 'recurring' | 'opportunity';
  severity: 'critical' | 'warning' | 'positive' | 'info';
  title: string;
  summary: string;
  impactCents: number;
  status: 'active' | 'applied' | 'dismissed';
  fingerprint: string;
  suggestedPrompt: string;
}

export interface ActionPlanStep {
  id: string;
  text: string;
  done: boolean;
}

export interface ActionPlan {
  id: string;
  planType: 'budget_builder' | 'emergency_fund' | 'debt_payoff';
  title: string;
  subtitle: string;
  steps: ActionPlanStep[];
  proposedBudgets?: { categoryId: string; categoryName: string; limitCents: number }[];
  status: 'active' | 'applied';
}

export interface CoachCitation {
  label: string;
  cents?: number;
  raw?: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: CoachCitation[];
  modelUsed?: string;
  createdAt: string;
}

export type QuickLogAction =
  | { kind: 'affordability'; amountCents: number; label: string }
  | { kind: 'transfer'; amountCents: number; toAccountHint: string }
  | { kind: 'lending'; amountCents: number; person: string }
  | { kind: 'bill_settlement'; amountCents: number; billHint: string }
  | {
      kind: 'transaction';
      type: TransactionType;
      amountCents: number;
      merchant: string;
      categoryName: string;
      accountHint?: string;
    };
