import type { NavTab } from '../../context/FinanceContext';

export interface GuideStep {
  id: string;
  tab: NavTab;
  targetSelector: string | null;
  mobileFallbackSelector?: string;
  title: string;
  touchHint: string;
  getSpeechText: (displayName: string) => string;
}

export const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'welcome',
    tab: 'home',
    targetSelector: null,
    title: 'Welcome to Verdant',
    touchHint: 'Tap Start Tour',
    getSpeechText: (name) =>
      `Hi ${name}. Here is a quick tour of Verdant. Tap Next to see each feature, or reopen this anytime from Guide in the top bar.`,
  },
  {
    id: 'connect-bank',
    tab: 'home',
    targetSelector: '#hero-connect-bank',
    title: '1. Bank Cards & Deck',
    touchHint: 'Tap Connect Bank',
    getSpeechText: () =>
      'Add BPI, MariBank, GoTyme, GCash, Maya, BDO, or Cash. Edit, remove with quick Undo, or hide balances right on each card, and tap the floating plus button on mobile to fan your cards.',
  },
  {
    id: 'overview-kpis',
    tab: 'home',
    targetSelector: '#overview-kpis',
    title: '2. Metrics & Daily Safe Spend',
    touchHint: 'Live totals',
    getSpeechText: () =>
      'Liquid Cash sums non-credit balances. Safe to Spend subtracts unpaid bills, installments, and minimum debt, and displays your daily spend limit for the days left this month. Commitments and Runway update live as accounts change.',
  },
  {
    id: 'quick-log',
    tab: 'home',
    targetSelector: '#quick-log-input',
    title: '3. Quick Log, Scanner & Afford Check',
    touchHint: 'Type or scan',
    getSpeechText: () =>
      'Type Coffee 150, Salary 25000, Transfer 500 to GoTyme, or afford 3500 shoes to check affordability without changing balances. Tap the camera icon beside the bar to scan receipts or GCash, Maya, and BPI screenshots automatically.',
  },
  {
    id: 'accounts-bills',
    tab: 'accounts',
    targetSelector: '#accounts-schedule-bill-btn',
    title: '4. Bills, Forecast & Payday Split',
    touchHint: 'Schedule a bill',
    getSpeechText: () =>
      'Schedule recurring bills linked to an account to forecast month-end cash and spot shortfalls early. Tap Split Payday to divide one deposit across multiple accounts in one tap, with Undo if needed.',
  },
  {
    id: 'ledger-csv',
    tab: 'ledger',
    targetSelector: '#open-csv-wizard-btn',
    title: '5. Transactions, Swipe & Archive',
    touchHint: 'Swipe or import',
    getSpeechText: () =>
      'Search and filter by type, bank, or category, log manually, or import CSV statements. On mobile, swipe any transaction left to move it to Archive (restore anytime in the Archive tab) or right to Delete with confirmation.',
  },
  {
    id: 'budgets',
    tab: 'budgets',
    targetSelector: '#add-budget-open-btn',
    title: '6. Income-Based Budgets',
    touchHint: 'Set income first',
    getSpeechText: () =>
      "Set your monthly income first, then create only the custom categories you want under Needs or Wants. Each progress bar marks today's spending pace.",
  },
  {
    id: 'goals-debt',
    tab: 'goals',
    targetSelector: '#goals-page-header',
    title: '7. Goals, Debt & Subscription Radar',
    touchHint: 'Radar & simulator',
    getSpeechText: () =>
      'Track installments, lent money, savings targets, and recurring subscriptions with Subscription Radar to see how canceling unused charges speeds up debt payoff. Drag the Debt Simulator slider to compare Highest Interest vs Smallest Debt.',
  },
  {
    id: 'ai-coach',
    tab: 'coach',
    targetSelector: '#coach-page-input',
    title: '8. AI Coach & Actions',
    touchHint: 'Ask or act',
    getSpeechText: () =>
      'Ask account, bill, or affordability questions, or tell the coach to act, such as add 1,500 pesos on my GCash. Your daily 25-reply quota is shown at the top, alongside Proactive Insights and Action Plans.',
  },
  {
    id: 'header-settings',
    tab: 'settings',
    targetSelector: '#settings-legal-card',
    title: '9. Currency, Privacy & Settings',
    touchHint: 'Account & policies',
    getSpeechText: () =>
      'On desktop, use the top bar to switch currencies (including PHP, USD, and AED, auto-converting all bank cards and totals), switch theme, hide balances, open alerts, or replay Guide. On phone, open the menu button to access currency, theme, and Guide. Settings exports CSV, Monthly Summary reports, and JSON backups, opens legal policies, and signs out.',
  },
];
