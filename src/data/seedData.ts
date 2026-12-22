import { computeImportHash } from '../engine/csvParser';
import type {
  ActionPlan,
  BankKey,
  Budget,
  CardNetwork,
  Category,
  CoachMessage,
  Debt,
  ExpectedIncome,
  Installment,
  MonthlyBill,
  Receivable,
  SavingsGoal,
  SpendingInsight,
  Transaction,
  UserProfile,
  VirtualAccount,
} from '../engine/types';

export interface BankTemplate {
  key: BankKey;
  label: string;
  defaultName: string;
  defaultType: VirtualAccount['accountType'];
  last4: string;
  network: CardNetwork;
}

export const BANK_CATALOG: BankTemplate[] = [
  { key: 'bpi', label: 'BPI', defaultName: 'BPI Savings & Checking', defaultType: 'checking', last4: '4821', network: 'mastercard' },
  { key: 'gcash', label: 'GCash', defaultName: 'GCash Wallet', defaultType: 'ewallet', last4: '7720', network: 'visa' },
  { key: 'maya', label: 'Maya', defaultName: 'Maya High-Yield Savings', defaultType: 'savings', last4: '9014', network: 'mastercard' },
  { key: 'bdo', label: 'BDO', defaultName: 'BDO Rewards Card', defaultType: 'credit', last4: '3319', network: 'visa' },
  { key: 'maribank', label: 'MariBank', defaultName: 'MariBank Savings', defaultType: 'savings', last4: '5418', network: 'mastercard' },
  { key: 'gotyme', label: 'GoTyme', defaultName: 'GoTyme Go Save', defaultType: 'savings', last4: '8824', network: 'visa' },
  { key: 'unionbank', label: 'UnionBank', defaultName: 'UnionBank Checking', defaultType: 'checking', last4: '6104', network: 'visa' },
  { key: 'metrobank', label: 'Metrobank', defaultName: 'Metrobank Payroll', defaultType: 'checking', last4: '2208', network: 'mastercard' },
  { key: 'chase', label: 'Chase', defaultName: 'Chase Total Checking', defaultType: 'checking', last4: '3104', network: 'visa' },
  { key: 'cash', label: 'Cash', defaultName: 'Cash Reserve', defaultType: 'cash', last4: '0000', network: 'mastercard' },
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-salary', name: 'Salary', type: 'income', bucket: 'income', color: '#4ADE80', isDefault: true },
  { id: 'cat-housing', name: 'Housing', type: 'expense', bucket: 'needs', color: '#60A5FA', isDefault: true },
  { id: 'cat-groceries', name: 'Groceries', type: 'expense', bucket: 'needs', color: '#34D399', isDefault: true },
  { id: 'cat-utilities', name: 'Utilities & Bills', type: 'expense', bucket: 'needs', color: '#38BDF8', isDefault: true },
  { id: 'cat-transit', name: 'Transportation', type: 'expense', bucket: 'needs', color: '#A78BFA', isDefault: true },
  { id: 'cat-dining', name: 'Dining Out', type: 'expense', bucket: 'wants', color: '#FBBF24', isDefault: true },
  { id: 'cat-subs', name: 'Subscriptions', type: 'expense', bucket: 'wants', color: '#FB923C', isDefault: true },
  { id: 'cat-shopping', name: 'Shopping', type: 'expense', bucket: 'wants', color: '#F472B6', isDefault: true },
  { id: 'cat-debt', name: 'Debt Payment', type: 'expense', bucket: 'needs', color: '#F87171', isDefault: true },
];

export interface VerdantStoreState {
  activeMonth: string;
  dayOfMonth: number;
  daysInMonth: number;
  profile: UserProfile;
  categories: Category[];
  accounts: VirtualAccount[];
  bills: MonthlyBill[];
  expectedIncome: ExpectedIncome[];
  installments: Installment[];
  receivables: Receivable[];
  transactions: Transaction[];
  deletedTransactionImportHashes?: string[];
  budgets: Budget[];
  goals: SavingsGoal[];
  debts: Debt[];
  insights: SpendingInsight[];
  actionPlans: ActionPlan[];
  messages: CoachMessage[];
  dismissedAlertIds: string[];
}

export function createEmptyUserState(profile: Partial<UserProfile>): VerdantStoreState {
  const now = new Date();
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const activeMonth = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const displayName = profile.displayName?.trim() || 'Member';

  return {
    activeMonth,
    dayOfMonth,
    daysInMonth,
    profile: {
      id: profile.id ?? `user-${Date.now()}`,
      displayName,
      email: profile.email,
      currency: profile.currency ?? 'USD',
      monthlyIncomeCents: profile.monthlyIncomeCents ?? 0,
      budgetStyle: profile.budgetStyle ?? '50_30_20',
      coachTone: profile.coachTone ?? 'balanced',
      onboardingCompleted: profile.onboardingCompleted ?? false,
      legalAcceptedAt: profile.legalAcceptedAt,
      legalVersion: profile.legalVersion,
    },
    categories: DEFAULT_CATEGORIES,
    accounts: [],
    bills: [],
    expectedIncome: [],
    installments: [],
    receivables: [],
    transactions: [],
    budgets: [],
    goals: [],
    debts: [],
    insights: [],
    actionPlans: [],
    messages: [
      {
        id: 'msg-welcome',
        role: 'assistant',
        modelUsed: 'Verdant Private AI Coach',
        content: `Welcome to your private Verdant workspace, **${displayName}**!\n\nYour account starts empty and isolated to your profile.\n\n**Getting started:**\n1. Click **Connect Bank** to add BPI, MariBank, GoTyme, GCash, Maya, BDO, or a Cash wallet in your preferred currency.\n2. Use **Quick Log** or **Record** to track income and expenses.\n3. Schedule monthly bills to track upcoming due dates and balances.\n\nAsk me anything about budgeting, affordability, or debt payoff whenever you are ready.`,
        createdAt: now.toISOString(),
      },
    ],
    dismissedAlertIds: [],
  };
}

export function createInitialSandboxState(): VerdantStoreState {
  const txList: Transaction[] = [
    // December 2026 (Current Month)
    { id: 't-dec-1', accountId: 'acc1', categoryId: 'cat-salary', categoryName: 'Salary', type: 'income', bucket: 'income', amountCents: 290000, merchant: 'Acme Corp Payroll', occurredOn: '2026-12-15', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-dec-2', accountId: 'acc4', categoryId: 'cat-dining', categoryName: 'Dining Out', type: 'expense', bucket: 'wants', amountCents: 7450, merchant: 'Osteria Verde', occurredOn: '2026-12-14', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-dec-3', accountId: 'acc1', categoryId: 'cat-groceries', categoryName: 'Groceries', type: 'expense', bucket: 'needs', amountCents: 11840, merchant: 'Trader Joes Market', occurredOn: '2026-12-13', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-dec-4', accountId: 'acc2', categoryId: 'cat-transit', categoryName: 'Transportation', type: 'expense', bucket: 'needs', amountCents: 9600, merchant: 'Metro Transit Pass', occurredOn: '2026-12-11', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-dec-5', accountId: 'acc2', categoryId: 'cat-dining', categoryName: 'Dining Out', type: 'expense', bucket: 'wants', amountCents: 1850, merchant: 'Verve Coffee Roasters', occurredOn: '2026-12-10', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-dec-6', accountId: 'acc4', categoryId: 'cat-subs', categoryName: 'Subscriptions', type: 'expense', bucket: 'wants', amountCents: 2299, merchant: 'Netflix Premium', occurredOn: '2026-12-08', isRecurring: true, source: 'manual', importHash: computeImportHash('2026-12-08', 'Netflix Premium', 2299, 'expense'), status: 'Cleared' },
    { id: 't-dec-7', accountId: 'acc1', categoryId: 'cat-utilities', categoryName: 'Utilities & Bills', type: 'expense', bucket: 'needs', amountCents: 14200, merchant: 'City Electric & Water', occurredOn: '2026-12-07', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-dec-8', accountId: 'acc1', categoryId: 'cat-groceries', categoryName: 'Groceries', type: 'expense', bucket: 'needs', amountCents: 13260, merchant: 'Whole Foods Market', occurredOn: '2026-12-06', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-dec-9', accountId: 'acc4', categoryId: 'cat-subs', categoryName: 'Subscriptions', type: 'expense', bucket: 'wants', amountCents: 1699, merchant: 'Spotify Duo', occurredOn: '2026-12-05', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-dec-10', accountId: 'acc2', categoryId: 'cat-dining', categoryName: 'Dining Out', type: 'expense', bucket: 'wants', amountCents: 5200, merchant: 'Ramen Nagi', occurredOn: '2026-12-04', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-dec-11', accountId: 'acc4', categoryId: 'cat-shopping', categoryName: 'Shopping', type: 'expense', bucket: 'wants', amountCents: 9800, merchant: 'Uniqlo Online', occurredOn: '2026-12-03', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-dec-12', accountId: 'acc1', categoryId: 'cat-dining', categoryName: 'Dining Out', type: 'expense', bucket: 'wants', amountCents: 8900, merchant: 'Sweetgreen Lunch', occurredOn: '2026-12-02', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-dec-13', accountId: 'acc1', categoryId: 'cat-housing', categoryName: 'Housing', type: 'expense', bucket: 'needs', amountCents: 165000, merchant: 'Parkside Apartments', occurredOn: '2026-12-01', isRecurring: true, source: 'bill_payment', status: 'Cleared' },
    { id: 't-dec-14', accountId: 'acc1', categoryId: 'cat-salary', categoryName: 'Salary', type: 'income', bucket: 'income', amountCents: 290000, merchant: 'Acme Corp Payroll', occurredOn: '2026-12-01', isRecurring: true, source: 'manual', status: 'Cleared' },

    // November 2026
    { id: 't-nov-1', accountId: 'acc1', categoryId: 'cat-salary', categoryName: 'Salary', type: 'income', bucket: 'income', amountCents: 580000, merchant: 'Acme Corp Payroll', occurredOn: '2026-11-15', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-nov-2', accountId: 'acc1', categoryId: 'cat-housing', categoryName: 'Housing', type: 'expense', bucket: 'needs', amountCents: 165000, merchant: 'Parkside Apartments', occurredOn: '2026-11-01', isRecurring: true, source: 'bill_payment', status: 'Cleared' },
    { id: 't-nov-3', accountId: 'acc1', categoryId: 'cat-groceries', categoryName: 'Groceries', type: 'expense', bucket: 'needs', amountCents: 46500, merchant: 'Whole Foods & Groceries', occurredOn: '2026-11-18', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-nov-4', accountId: 'acc1', categoryId: 'cat-utilities', categoryName: 'Utilities & Bills', type: 'expense', bucket: 'needs', amountCents: 31200, merchant: 'Utilities & Fiber Bundle', occurredOn: '2026-11-14', isRecurring: true, source: 'bill_payment', status: 'Cleared' },
    { id: 't-nov-5', accountId: 'acc4', categoryId: 'cat-dining', categoryName: 'Dining Out', type: 'expense', bucket: 'wants', amountCents: 28900, merchant: 'Restaurants & Coffee', occurredOn: '2026-11-22', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-nov-6', accountId: 'acc4', categoryId: 'cat-subs', categoryName: 'Subscriptions', type: 'expense', bucket: 'wants', amountCents: 1899, merchant: 'Netflix Premium', occurredOn: '2026-11-08', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-nov-7', accountId: 'acc4', categoryId: 'cat-subs', categoryName: 'Subscriptions', type: 'expense', bucket: 'wants', amountCents: 1699, merchant: 'Spotify Duo', occurredOn: '2026-11-05', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-nov-8', accountId: 'acc4', categoryId: 'cat-shopping', categoryName: 'Shopping', type: 'expense', bucket: 'wants', amountCents: 16800, merchant: 'Department Store', occurredOn: '2026-11-24', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-nov-9', accountId: 'acc2', categoryId: 'cat-transit', categoryName: 'Transportation', type: 'expense', bucket: 'needs', amountCents: 14500, merchant: 'Metro Transit Pass', occurredOn: '2026-11-11', isRecurring: true, source: 'manual', status: 'Cleared' },

    // October 2026
    { id: 't-oct-1', accountId: 'acc1', categoryId: 'cat-salary', categoryName: 'Salary', type: 'income', bucket: 'income', amountCents: 580000, merchant: 'Acme Corp Payroll', occurredOn: '2026-10-15', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-oct-2', accountId: 'acc1', categoryId: 'cat-housing', categoryName: 'Housing', type: 'expense', bucket: 'needs', amountCents: 165000, merchant: 'Parkside Apartments', occurredOn: '2026-10-01', isRecurring: true, source: 'bill_payment', status: 'Cleared' },
    { id: 't-oct-3', accountId: 'acc1', categoryId: 'cat-groceries', categoryName: 'Groceries', type: 'expense', bucket: 'needs', amountCents: 51000, merchant: 'Whole Foods & Groceries', occurredOn: '2026-10-17', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-oct-4', accountId: 'acc1', categoryId: 'cat-utilities', categoryName: 'Utilities & Bills', type: 'expense', bucket: 'needs', amountCents: 33400, merchant: 'Utilities & Fiber Bundle', occurredOn: '2026-10-14', isRecurring: true, source: 'bill_payment', status: 'Cleared' },
    { id: 't-oct-5', accountId: 'acc4', categoryId: 'cat-dining', categoryName: 'Dining Out', type: 'expense', bucket: 'wants', amountCents: 34200, merchant: 'Restaurants & Coffee', occurredOn: '2026-10-20', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-oct-6', accountId: 'acc4', categoryId: 'cat-subs', categoryName: 'Subscriptions', type: 'expense', bucket: 'wants', amountCents: 1899, merchant: 'Netflix Premium', occurredOn: '2026-10-08', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-oct-7', accountId: 'acc4', categoryId: 'cat-shopping', categoryName: 'Shopping', type: 'expense', bucket: 'wants', amountCents: 21900, merchant: 'Home Supplies', occurredOn: '2026-10-25', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-oct-8', accountId: 'acc2', categoryId: 'cat-transit', categoryName: 'Transportation', type: 'expense', bucket: 'needs', amountCents: 15200, merchant: 'Metro Transit Pass', occurredOn: '2026-10-11', isRecurring: true, source: 'manual', status: 'Cleared' },

    // September 2026
    { id: 't-sep-1', accountId: 'acc1', categoryId: 'cat-salary', categoryName: 'Salary', type: 'income', bucket: 'income', amountCents: 560000, merchant: 'Acme Corp Payroll', occurredOn: '2026-09-15', isRecurring: true, source: 'manual', status: 'Cleared' },
    { id: 't-sep-2', accountId: 'acc1', categoryId: 'cat-housing', categoryName: 'Housing', type: 'expense', bucket: 'needs', amountCents: 165000, merchant: 'Parkside Apartments', occurredOn: '2026-09-01', isRecurring: true, source: 'bill_payment', status: 'Cleared' },
    { id: 't-sep-3', accountId: 'acc1', categoryId: 'cat-groceries', categoryName: 'Groceries', type: 'expense', bucket: 'needs', amountCents: 48500, merchant: 'Whole Foods & Groceries', occurredOn: '2026-09-16', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-sep-4', accountId: 'acc1', categoryId: 'cat-utilities', categoryName: 'Utilities & Bills', type: 'expense', bucket: 'needs', amountCents: 31900, merchant: 'Utilities & Fiber Bundle', occurredOn: '2026-09-14', isRecurring: true, source: 'bill_payment', status: 'Cleared' },
    { id: 't-sep-5', accountId: 'acc4', categoryId: 'cat-dining', categoryName: 'Dining Out', type: 'expense', bucket: 'wants', amountCents: 27800, merchant: 'Dining Out', occurredOn: '2026-09-20', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-sep-6', accountId: 'acc4', categoryId: 'cat-shopping', categoryName: 'Shopping', type: 'expense', bucket: 'wants', amountCents: 18500, merchant: 'Retail Purchase', occurredOn: '2026-09-22', isRecurring: false, source: 'manual', status: 'Cleared' },
    { id: 't-sep-7', accountId: 'acc2', categoryId: 'cat-transit', categoryName: 'Transportation', type: 'expense', bucket: 'needs', amountCents: 14100, merchant: 'Metro Transit Pass', occurredOn: '2026-09-11', isRecurring: true, source: 'manual', status: 'Cleared' },
  ];

  return {
    activeMonth: '2026-12',
    dayOfMonth: 16,
    daysInMonth: 31,
    profile: {
      id: 'sandbox-user',
      displayName: 'Verdant Member',
      currency: 'USD',
      monthlyIncomeCents: 580000,
      budgetStyle: '50_30_20',
      coachTone: 'balanced',
      onboardingCompleted: true,
    },
    categories: DEFAULT_CATEGORIES,
    accounts: [
      { id: 'acc1', bankKey: 'bpi', institutionName: 'BPI', accountName: 'BPI Savings & Checking', accountType: 'checking', last4: '4821', expiry: '08/28', network: 'mastercard', balanceCents: 428050, lastSyncedAt: new Date().toISOString() },
      { id: 'acc2', bankKey: 'gcash', institutionName: 'GCash', accountName: 'GCash Wallet', accountType: 'ewallet', last4: '7720', expiry: '11/27', network: 'visa', balanceCents: 18500, lastSyncedAt: new Date().toISOString() },
      { id: 'acc3', bankKey: 'maya', institutionName: 'Maya', accountName: 'Maya High-Yield Savings', accountType: 'savings', last4: '9014', expiry: '04/29', network: 'mastercard', balanceCents: 1025000, apy: '4.35% APY', lastSyncedAt: new Date().toISOString() },
      { id: 'acc4', bankKey: 'bdo', institutionName: 'BDO', accountName: 'BDO Rewards Card', accountType: 'credit', last4: '3319', expiry: '06/28', network: 'visa', balanceCents: -420000, creditLimitCents: 1000000, dueDay: 16, lastSyncedAt: new Date().toISOString() },
    ],
    bills: [
      { id: 'b1', name: 'Fiber Home Internet', categoryId: 'cat-utilities', categoryName: 'Utilities & Bills', amountCents: 7900, dueDay: 14, accountId: 'acc1', remindDaysBefore: 3, isActive: true, lastPaidMonth: null },
      { id: 'b2', name: 'BDO Card Minimum Due', categoryId: 'cat-debt', categoryName: 'Debt Payment', amountCents: 12500, dueDay: 16, accountId: 'acc1', remindDaysBefore: 3, isActive: true, lastPaidMonth: null },
      { id: 'b3', name: 'Mobile Postpaid Plan', categoryId: 'cat-utilities', categoryName: 'Utilities & Bills', amountCents: 6500, dueDay: 18, accountId: 'acc2', remindDaysBefore: 3, isActive: true, lastPaidMonth: null },
      { id: 'b4', name: 'Health & Dental Insurance', categoryId: 'cat-utilities', categoryName: 'Utilities & Bills', amountCents: 21500, dueDay: 19, accountId: 'acc2', remindDaysBefore: 5, isActive: true, lastPaidMonth: null },
      { id: 'b5', name: 'Cloud Storage + Gym', categoryId: 'cat-subs', categoryName: 'Subscriptions', amountCents: 6800, dueDay: 25, accountId: 'acc4', remindDaysBefore: 3, isActive: true, lastPaidMonth: null },
      { id: 'b6', name: 'Parkside Apartments Rent', categoryId: 'cat-housing', categoryName: 'Housing', amountCents: 165000, dueDay: 1, accountId: 'acc1', remindDaysBefore: 5, isActive: true, lastPaidMonth: '2026-12' },
    ],
    expectedIncome: [
      { id: 'inc1', name: 'Bi-Weekly Payroll Deposit', amountCents: 290000, dueDay: 30, accountId: 'acc1' },
    ],
    installments: [
      { id: 'inst1', name: 'MacBook Air M4 (0% Plan)', monthlyCents: 12500, paidMonths: 7, totalMonths: 12, dueDay: 20, accountId: 'acc4', lastPaidMonth: null },
      { id: 'inst2', name: 'Ergonomic Workstation (0%)', monthlyCents: 4500, paidMonths: 4, totalMonths: 6, dueDay: 22, accountId: 'acc4', lastPaidMonth: null },
    ],
    receivables: [
      { id: 'rec1', person: 'Marco Reyes', note: 'Dinner Split', amountCents: 6200, dueLabel: 'Due Dec 18', collected: false },
      { id: 'rec2', person: 'Elena Cruz', note: 'Concert Ticket Advance', amountCents: 14000, dueLabel: 'Due Dec 22', collected: false },
    ],
    transactions: txList,
    budgets: [
      { id: 'bud-1', categoryId: 'cat-housing', categoryName: 'Housing', bucket: 'needs', month: '2026-12', limitCents: 165000 },
      { id: 'bud-2', categoryId: 'cat-groceries', categoryName: 'Groceries', bucket: 'needs', month: '2026-12', limitCents: 52000 },
      { id: 'bud-3', categoryId: 'cat-utilities', categoryName: 'Utilities & Bills', bucket: 'needs', month: '2026-12', limitCents: 38000 },
      { id: 'bud-4', categoryId: 'cat-transit', categoryName: 'Transportation', bucket: 'needs', month: '2026-12', limitCents: 18000 },
      { id: 'bud-5', categoryId: 'cat-dining', categoryName: 'Dining Out', bucket: 'wants', month: '2026-12', limitCents: 32000 },
      { id: 'bud-6', categoryId: 'cat-subs', categoryName: 'Subscriptions', bucket: 'wants', month: '2026-12', limitCents: 10000 },
      { id: 'bud-7', categoryId: 'cat-shopping', categoryName: 'Shopping', bucket: 'wants', month: '2026-12', limitCents: 22000 },

      // Previous month (November) budgets for Copy Last Month support
      { id: 'bud-n1', categoryId: 'cat-housing', categoryName: 'Housing', bucket: 'needs', month: '2026-11', limitCents: 165000 },
      { id: 'bud-n2', categoryId: 'cat-groceries', categoryName: 'Groceries', bucket: 'needs', month: '2026-11', limitCents: 50000 },
      { id: 'bud-n3', categoryId: 'cat-utilities', categoryName: 'Utilities & Bills', bucket: 'needs', month: '2026-11', limitCents: 36000 },
      { id: 'bud-n4', categoryId: 'cat-transit', categoryName: 'Transportation', bucket: 'needs', month: '2026-11', limitCents: 18000 },
      { id: 'bud-n5', categoryId: 'cat-dining', categoryName: 'Dining Out', bucket: 'wants', month: '2026-11', limitCents: 30000 },
      { id: 'bud-n6', categoryId: 'cat-subs', categoryName: 'Subscriptions', bucket: 'wants', month: '2026-11', limitCents: 9000 },
      { id: 'bud-n7', categoryId: 'cat-shopping', categoryName: 'Shopping', bucket: 'wants', month: '2026-11', limitCents: 20000 },
    ],
    goals: [
      { id: 'g1', name: 'Emergency Reserve (6 Months)', goalType: 'emergency', targetCents: 1500000, currentCents: 1025000, monthlyContributionCents: 50000, targetDate: 'Sep 2027' },
      { id: 'g2', name: 'Kyoto Travel Reserve', goalType: 'travel', targetCents: 360000, currentCents: 215000, monthlyContributionCents: 20000, targetDate: 'Oct 2027' },
      { id: 'g3', name: 'Equipment Upgrade Fund', goalType: 'purchase', targetCents: 180000, currentCents: 120000, monthlyContributionCents: 15000, targetDate: 'Apr 2027' },
    ],
    debts: [
      { id: 'd1', name: 'BDO Rewards Card', debtType: 'Credit Card', balanceCents: 420000, aprBps: 2199, minPaymentCents: 12500, dueDay: 16 },
      { id: 'd2', name: 'Education Loan', debtType: 'Installment Loan', balanceCents: 860000, aprBps: 525, minPaymentCents: 14500, dueDay: 20 },
      { id: 'd3', name: 'Clinic Payment Plan', debtType: 'Personal Plan', balanceCents: 115000, aprBps: 990, minPaymentCents: 6500, dueDay: 24 },
    ],
    insights: [],
    actionPlans: [],
    messages: [
      {
        id: 'msg-welcome',
        role: 'assistant',
        modelUsed: 'Gemini 2.5 Flash · Grounded',
        content:
          '**Financial Pulse: Dec 16, 2026**\n\nAcross BPI, GCash, and Maya you hold **$14,715.50** in liquid funds, projecting **$16,893.50** by Dec 31 after **$722.00** in remaining bills/installments and your **$2,900.00** Dec 30 payroll.\n\n**Items needing attention:**\n1. **Fiber Home Internet ($79.00)** is 2 days past its Dec 14 deadline on BPI.\n2. **BDO Card Minimum Due ($125.00)** is due today (Dec 16).\n3. **GCash Wallet (•••• 7720)** holds $185.00 against $280.00 due Dec 18–19, and a $150 transfer from BPI covers both.',
        citations: [
          { label: 'Total Liquid Cash', cents: 1471550 },
          { label: 'Projected Dec 31 Cash', cents: 1689350 },
          { label: 'Unpaid Bills + Installments', cents: 72200 },
          { label: 'GCash Coverage Gap', cents: -9500 },
        ],
        createdAt: new Date().toISOString(),
      },
    ],
    dismissedAlertIds: [],
  };
}
