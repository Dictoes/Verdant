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
      `Hi ${name}. Quick tour of Verdant. Tap Next to see each tool, or reopen this anytime from Guide in the top bar.`,
  },
  {
    id: 'connect-bank',
    tab: 'home',
    targetSelector: '#hero-connect-bank',
    title: '1. Connect Bank',
    touchHint: 'Tap Connect Bank',
    getSpeechText: () =>
      'Add BPI, MariBank, GoTyme, GCash, Maya, BDO, or Cash in your currency. Edit or remove directly on each card, or tap plus on mobile to fan your cards.',
  },
  {
    id: 'overview-kpis',
    tab: 'home',
    targetSelector: '#overview-kpis',
    title: '2. Summary Metrics',
    touchHint: 'Live totals',
    getSpeechText: () =>
      'Liquid Cash sums non-credit balances. Safe to Spend subtracts unpaid bills, installments, planned savings, and minimum debt payments from that cash. Commitments shows what is due this month. Runway estimates months covered by savings.',
  },
  {
    id: 'quick-log',
    tab: 'home',
    targetSelector: '#quick-log-input',
    title: '3. Quick Log',
    touchHint: 'Type and send',
    getSpeechText: () =>
      'Type Coffee 150 via MariBank, Salary 25000, Transfer 500 to GoTyme, or Lent Alex 300, check the preview, then press Enter to update balances, ledger, and budgets together.',
  },
  {
    id: 'accounts-bills',
    tab: 'accounts',
    targetSelector: '#accounts-schedule-bill-btn',
    title: '4. Bills & Forecast',
    touchHint: 'Schedule a bill',
    getSpeechText: () =>
      'Schedule recurring bills linked to an account. Verdant forecasts end-of-month cash, flags low balances early, and deducts the amount when you tap Mark Paid.',
  },
  {
    id: 'ledger-csv',
    tab: 'ledger',
    targetSelector: '#open-csv-wizard-btn',
    title: '5. Transactions & CSV',
    touchHint: 'Import CSV',
    getSpeechText: () =>
      'Search and filter entries by type, bank, or category. Tap Record Entry to log manually, or Import CSV to upload statements with auto-categories and duplicate blocking.',
  },
  {
    id: 'budgets',
    tab: 'budgets',
    targetSelector: '#add-budget-open-btn',
    title: '6. Custom Budgets',
    touchHint: 'Add Budget',
    getSpeechText: () =>
      "Add only the categories you want, like food, rent, or load, under Needs or Wants. The vertical line on each bar shows today's spending pace.",
  },
  {
    id: 'goals-debt',
    tab: 'goals',
    targetSelector: '#goals-page-header',
    title: '7. Goals & Debt',
    touchHint: 'Goals & payoff',
    getSpeechText: () =>
      'Track installments in your forecast, collect money owed back into your main account, monitor savings targets, and drag the Debt Simulator slider to compare Highest Interest vs Smallest Debt.',
  },
  {
    id: 'ai-coach',
    tab: 'coach',
    targetSelector: '#coach-page-input',
    title: '8. AI Coach',
    touchHint: 'Ask a question',
    getSpeechText: () =>
      'Ask affordability or bill questions using live balances. Switch tabs for Proactive Insights on overspending and subscriptions, or checkable Action Plans.',
  },
  {
    id: 'header-settings',
    tab: 'settings',
    targetSelector: '#settings-legal-card',
    title: '9. Top Bar & Settings',
    touchHint: 'Account & policies',
    getSpeechText: () =>
      'Top bar switches currency, theme, alerts, and Guide. Settings updates your income baseline, exports CSV or JSON backups, opens legal policies, and signs out.',
  },
];
