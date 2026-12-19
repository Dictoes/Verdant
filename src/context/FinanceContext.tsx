import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { BANK_CATALOG, type VerdantStoreState } from '../data/seedData';
import { formatMoney, type FormatMoneyOptions } from '../engine/currency';
import {
  buildActionPlan,
  computeFinancialSnapshot,
  detectRecurringCharges,
} from '../engine/financeEngine';
import { parseQuickLogInput } from '../engine/quickLogParser';
import type {
  ActionPlan,
  BankKey,
  CoachMessage,
  CurrencyCode,
  Debt,
  FinancialSnapshot,
  RecurringCharge,
  Transaction,
  UserProfile,
  VirtualAccount,
} from '../engine/types';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  computeInsightsAndPlans,
  getActiveSessionUser,
  loadSandboxState,
  requestCoachResponse,
  resetSandboxState,
  saveSandboxState,
  signOutFromSupabase,
} from '../services/financeService';

export type NavTab = 'home' | 'accounts' | 'ledger' | 'budgets' | 'goals' | 'coach' | 'settings';
export type ThemeMode = 'light' | 'dark';

interface FinanceContextValue {
  state: VerdantStoreState;
  snapshot: FinancialSnapshot;
  recurringCharges: RecurringCharge[];
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  carouselIndex: number;
  selectedAccountId: string;
  rotateCarousel: (dir: -1 | 1) => void;
  selectBankCard: (accountId: string) => void;
  formatAmt: (cents: number, opts?: FormatMoneyOptions) => string;

  // Mode & Auth
  mode: 'sandbox' | 'supabase';
  userEmail: string | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  signOut: () => Promise<void>;

  // Drawers & Modals
  coachDrawerOpen: boolean;
  openCoachDrawer: (prefillPrompt?: string) => void;
  closeCoachDrawer: () => void;
  alertsDrawerOpen: boolean;
  setAlertsDrawerOpen: (open: boolean) => void;
  connectBankOpen: boolean;
  setConnectBankOpen: (open: boolean) => void;
  scheduleBillOpen: boolean;
  setScheduleBillOpen: (open: boolean) => void;
  addTxOpen: boolean;
  setAddTxOpen: (open: boolean) => void;
  csvImportOpen: boolean;
  setCsvImportOpen: (open: boolean) => void;

  // Ledger filtering
  txFilterAccountId: string;
  setTxFilterAccountId: (id: string) => void;

  // Quick Log & Instant Impact
  quickLogImpactHtml: string | null;
  dismissQuickLogImpact: () => void;
  runQuickLogCommand: (raw: string) => void;

  // Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Mutations
  setCurrency: (currency: CurrencyCode) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  setActiveMonth: (month: string) => void;
  reconcileAccounts: () => void;
  addVirtualAccount: (input: {
    bankKey: BankKey;
    institutionName: string;
    accountName: string;
    accountType: VirtualAccount['accountType'];
    last4: string;
    balanceCents: number;
  }) => void;
  transferBetweenAccounts: (fromId: string, toId: string, amountCents: number) => void;
  addMonthlyBill: (input: {
    name: string;
    amountCents: number;
    dueDay: number;
    accountId: string;
    remindDaysBefore: number;
    categoryName: string;
  }) => void;
  markBillPaid: (billId: string) => void;
  dismissAlert: (alertId: string) => void;
  addTransaction: (input: {
    type: 'income' | 'expense';
    merchant: string;
    amountCents: number;
    categoryName: string;
    accountId: string;
    occurredOn?: string;
  }) => void;
  importCsvTransactions: (
    rows: Array<{
      occurredOn: string;
      merchant: string;
      amountCents: number;
      type: 'income' | 'expense';
      categoryName: string;
      importHash: string;
    }>,
    accountId: string,
  ) => number;
  updateBudgetLimit: (budgetId: string, limitCents: number) => void;
  copyPreviousMonthBudgets: () => void;
  contributeGoal: (goalId: string, amountCents: number) => void;
  payInstallment: (installmentId: string) => void;
  collectReceivable: (receivableId: string) => void;
  addDebt: (input: Omit<Debt, 'id'>) => void;

  // AI Coach & Plans
  isCoachThinking: boolean;
  sendCoachMessage: (prompt: string) => Promise<void>;
  refreshInsights: () => void;
  updateInsightStatus: (id: string, status: 'applied' | 'dismissed') => void;
  generatePlan: (planType: ActionPlan['planType']) => void;
  applyBudgetPlan: (planId: string) => void;
  togglePlanStep: (planId: string, stepId: string) => void;
  resetDemoData: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<VerdantStoreState>(() => {
    const loaded = loadSandboxState();
    const { insights, plans } = computeInsightsAndPlans(loaded);
    return {
      ...loaded,
      insights: loaded.insights.length > 0 ? loaded.insights : insights,
      actionPlans: loaded.actionPlans.length > 0 ? loaded.actionPlans : plans,
    };
  });

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      return window.localStorage.getItem('verdant_theme_v1') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem('verdant_theme_v1', theme);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const [carouselIndex, setCarouselIndex] = useState(0);
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    () => state.accounts[0]?.id ?? 'acc1',
  );
  const [txFilterAccountId, setTxFilterAccountId] = useState<string>('All');

  const [mode, setMode] = useState<'sandbox' | 'supabase'>('sandbox');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [coachDrawerOpen, setCoachDrawerOpen] = useState(false);
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState(false);
  const [connectBankOpen, setConnectBankOpen] = useState(false);
  const [scheduleBillOpen, setScheduleBillOpen] = useState(false);
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  const [quickLogImpactHtml, setQuickLogImpactHtml] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isCoachThinking, setIsCoachThinking] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Persist local sandbox changes automatically
  useEffect(() => {
    saveSandboxState(state);
  }, [state]);

  // Check Supabase auth session if configured
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    getActiveSessionUser().then((user) => {
      if (user) {
        setMode('supabase');
        setUserEmail(user.email);
      }
    });
  }, []);

  const snapshot = useMemo<FinancialSnapshot>(
    () =>
      computeFinancialSnapshot({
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
      }),
    [state],
  );

  const recurringCharges = useMemo(
    () => detectRecurringCharges(state.transactions),
    [state.transactions],
  );

  const formatAmt = useCallback(
    (cents: number, opts?: FormatMoneyOptions) =>
      formatMoney(cents, state.profile.currency, opts),
    [state.profile.currency],
  );

  const rotateCarousel = useCallback(
    (dir: -1 | 1) => {
      setCarouselIndex((prev) => {
        const len = Math.max(1, state.accounts.length);
        const next = (prev + dir + len) % len;
        if (state.accounts[next]) {
          setSelectedAccountId(state.accounts[next].id);
        }
        return next;
      });
    },
    [state.accounts],
  );

  const selectBankCard = useCallback(
    (accountId: string) => {
      setSelectedAccountId(accountId);
      const idx = state.accounts.findIndex((a) => a.id === accountId);
      if (idx >= 0) setCarouselIndex(idx);
    },
    [state.accounts],
  );

  const setCurrency = useCallback(
    (currency: CurrencyCode) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, currency },
      }));
      showToast(`Switched display currency to ${currency}`);
    },
    [showToast],
  );

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
      showToast('Settings saved');
    },
    [showToast],
  );

  const setActiveMonth = useCallback((month: string) => {
    setState((prev) => ({ ...prev, activeMonth: month }));
  }, []);

  const reconcileAccounts = useCallback(() => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => ({ ...a, lastSyncedAt: nowIso })),
    }));
    showToast('All mirrored bank balances reconciled');
  }, [showToast]);

  const addVirtualAccount = useCallback(
    (input: {
      bankKey: BankKey;
      institutionName: string;
      accountName: string;
      accountType: VirtualAccount['accountType'];
      last4: string;
      balanceCents: number;
    }) => {
      const tpl = BANK_CATALOG.find((b) => b.key === input.bankKey) ?? BANK_CATALOG[4];
      const newAcc: VirtualAccount = {
        id: `acc-${Date.now()}`,
        bankKey: input.bankKey,
        institutionName: input.institutionName,
        accountName: input.accountName,
        accountType: input.accountType,
        last4: input.last4.padStart(4, '0').slice(-4),
        expiry: '12/29',
        network: tpl.network,
        balanceCents:
          input.accountType === 'credit'
            ? -Math.abs(input.balanceCents)
            : input.balanceCents,
        creditLimitCents: input.accountType === 'credit' ? 1000000 : undefined,
        lastSyncedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        accounts: [newAcc, ...prev.accounts],
      }));
      setCarouselIndex(0);
      setSelectedAccountId(newAcc.id);
      showToast(`Connected branded ${input.institutionName} card (•••• ${newAcc.last4})`);
    },
    [showToast],
  );

  const transferBetweenAccounts = useCallback(
    (fromId: string, toId: string, amountCents: number) => {
      if (fromId === toId || amountCents <= 0) return;
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const nextAccounts = prev.accounts.map((a) => {
          if (a.id === fromId) return { ...a, balanceCents: a.balanceCents - amountCents, lastSyncedAt: nowIso };
          if (a.id === toId) return { ...a, balanceCents: a.balanceCents + amountCents, lastSyncedAt: nowIso };
          return a;
        });
        const nextState = { ...prev, accounts: nextAccounts };
        const { insights } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights };
      });
    },
    [],
  );

  const addMonthlyBill = useCallback(
    (input: {
      name: string;
      amountCents: number;
      dueDay: number;
      accountId: string;
      remindDaysBefore: number;
      categoryName: string;
    }) => {
      setState((prev) => {
        const cat =
          prev.categories.find((c) => c.name === input.categoryName) ?? prev.categories[3];
        const newBill = {
          id: `bill-${Date.now()}`,
          name: input.name,
          categoryId: cat?.id ?? 'cat-utilities',
          categoryName: input.categoryName,
          amountCents: input.amountCents,
          dueDay: Math.min(31, Math.max(1, input.dueDay)),
          accountId: input.accountId,
          remindDaysBefore: input.remindDaysBefore,
          isActive: true,
          lastPaidMonth: null,
        };
        const nextState = { ...prev, bills: [...prev.bills, newBill] };
        const { insights } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights };
      });
      const diff = input.dueDay - state.dayOfMonth;
      if (diff <= input.remindDaysBefore) {
        showToast(
          `Alert activated: "${input.name}" is ${
            diff < 0 ? 'overdue' : diff === 0 ? 'due today' : `due in ${diff}d`
          }`,
        );
      } else {
        showToast(`Scheduled "${input.name}" on Cashflow Forecast`);
      }
    },
    [state.dayOfMonth, showToast],
  );

  const markBillPaid = useCallback(
    (billId: string) => {
      const target = state.bills.find((b) => b.id === billId);
      if (!target || target.lastPaidMonth === state.activeMonth) return;
      const nowIso = new Date().toISOString();

      setState((prev) => {
        const bill = prev.bills.find((b) => b.id === billId);
        if (!bill || bill.lastPaidMonth === prev.activeMonth) return prev;
        const acc = prev.accounts.find((a) => a.id === bill.accountId) ?? prev.accounts[0];
        const cat = prev.categories.find((c) => c.id === bill.categoryId);

        const nextBills = prev.bills.map((b) =>
          b.id === billId ? { ...b, lastPaidMonth: prev.activeMonth } : b,
        );
        const nextAccounts = prev.accounts.map((a) =>
          a.id === acc.id
            ? { ...a, balanceCents: a.balanceCents - bill.amountCents, lastSyncedAt: nowIso }
            : a,
        );
        const newTx: Transaction = {
          id: `billpay-${Date.now()}`,
          accountId: acc.id,
          categoryId: bill.categoryId,
          categoryName: bill.categoryName,
          type: 'expense',
          bucket: cat?.bucket === 'wants' ? 'wants' : 'needs',
          amountCents: bill.amountCents,
          merchant: `${bill.name} (Bill Payment)`,
          occurredOn: `${prev.activeMonth}-${String(prev.dayOfMonth).padStart(2, '0')}`,
          isRecurring: true,
          source: 'bill_payment',
          status: 'Cleared',
        };
        const nextState = {
          ...prev,
          bills: nextBills,
          accounts: nextAccounts,
          transactions: [newTx, ...prev.transactions],
        };
        const { insights } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights };
      });
      showToast(`Settled ${target.name} (${formatAmt(target.amountCents)})`);
    },
    [state.bills, state.activeMonth, formatAmt, showToast],
  );

  const dismissAlert = useCallback((alertId: string) => {
    setState((prev) => ({
      ...prev,
      dismissedAlertIds: [...prev.dismissedAlertIds, alertId],
    }));
  }, []);

  const addTransaction = useCallback(
    (input: {
      type: 'income' | 'expense';
      merchant: string;
      amountCents: number;
      categoryName: string;
      accountId: string;
      occurredOn?: string;
    }) => {
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const cat =
          prev.categories.find((c) => c.name === input.categoryName) ??
          prev.categories.find((c) => c.type === input.type) ??
          prev.categories[0];
        const acc = prev.accounts.find((a) => a.id === input.accountId) ?? prev.accounts[0];
        const delta = input.type === 'income' ? input.amountCents : -input.amountCents;

        const newTx: Transaction = {
          id: `tx-${Date.now()}`,
          accountId: acc.id,
          categoryId: cat.id,
          categoryName: cat.name,
          type: input.type,
          bucket: cat.bucket,
          amountCents: input.amountCents,
          merchant: input.merchant,
          occurredOn:
            input.occurredOn ??
            `${prev.activeMonth}-${String(prev.dayOfMonth).padStart(2, '0')}`,
          isRecurring: false,
          source: 'manual',
          status: 'Cleared',
        };
        const nextAccounts = prev.accounts.map((a) =>
          a.id === acc.id ? { ...a, balanceCents: a.balanceCents + delta, lastSyncedAt: nowIso } : a,
        );
        const nextState = {
          ...prev,
          accounts: nextAccounts,
          transactions: [newTx, ...prev.transactions],
        };
        const { insights } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights };
      });
      showToast(`Posted ${input.merchant} (${formatAmt(input.amountCents)})`);
    },
    [formatAmt, showToast],
  );

  const importCsvTransactions = useCallback(
    (
      rows: Array<{
        occurredOn: string;
        merchant: string;
        amountCents: number;
        type: 'income' | 'expense';
        categoryName: string;
        importHash: string;
      }>,
      accountId: string,
    ): number => {
      let importedCount = 0;
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const existingHashes = new Set(
          prev.transactions.map((t) => t.importHash).filter(Boolean) as string[],
        );
        const newEntries: Transaction[] = [];
        let balanceDelta = 0;

        for (const r of rows) {
          if (existingHashes.has(r.importHash)) continue;
          existingHashes.add(r.importHash);
          const cat =
            prev.categories.find((c) => c.name === r.categoryName) ??
            prev.categories.find((c) => c.type === r.type) ??
            prev.categories[0];
          balanceDelta += r.type === 'income' ? r.amountCents : -r.amountCents;
          newEntries.push({
            id: `csv-${Date.now()}-${newEntries.length}`,
            accountId,
            categoryId: cat.id,
            categoryName: cat.name,
            type: r.type,
            bucket: cat.bucket,
            amountCents: r.amountCents,
            merchant: r.merchant,
            occurredOn: r.occurredOn,
            isRecurring: false,
            source: 'csv',
            importHash: r.importHash,
            status: 'Cleared',
          });
        }
        importedCount = newEntries.length;
        if (importedCount === 0) return prev;

        const nextAccounts = prev.accounts.map((a) =>
          a.id === accountId
            ? { ...a, balanceCents: a.balanceCents + balanceDelta, lastSyncedAt: nowIso }
            : a,
        );
        const nextState = {
          ...prev,
          accounts: nextAccounts,
          transactions: [...newEntries, ...prev.transactions],
        };
        const { insights } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights };
      });
      return importedCount;
    },
    [],
  );

  const runQuickLogCommand = useCallback(
    (raw: string) => {
      const action = parseQuickLogInput(raw);
      if (!action) {
        showToast('Include an amount — e.g. "Groceries 68" or "Transfer 150 to GCash"');
        return;
      }

      if (action.kind === 'transfer') {
        const fromAcc = state.accounts[0];
        const toAcc =
          state.accounts.find(
            (a) =>
              a.institutionName.toLowerCase().includes(action.toAccountHint.toLowerCase()) ||
              a.accountName.toLowerCase().includes(action.toAccountHint.toLowerCase()),
          ) ?? state.accounts[1];
        if (fromAcc && toAcc && fromAcc.id !== toAcc.id) {
          transferBetweenAccounts(fromAcc.id, toAcc.id, action.amountCents);
          const newBal = toAcc.balanceCents + action.amountCents;
          setQuickLogImpactHtml(
            `Moved <strong>${formatAmt(action.amountCents)}</strong> from ${fromAcc.institutionName} to ${toAcc.institutionName}. ${toAcc.institutionName} balance is now <strong>${formatAmt(newBal)}</strong> — upcoming scheduled bills are covered.`,
          );
          showToast(`Transferred ${formatAmt(action.amountCents)} to ${toAcc.institutionName}`);
        }
        return;
      }

      if (action.kind === 'lending') {
        const primary = state.accounts[0];
        const nowIso = new Date().toISOString();
        setState((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.id === primary.id
              ? { ...a, balanceCents: a.balanceCents - action.amountCents, lastSyncedAt: nowIso }
              : a,
          ),
          receivables: [
            {
              id: `rec-${Date.now()}`,
              person: action.person,
              note: 'Quick-logged IOU',
              amountCents: action.amountCents,
              dueLabel: 'Open Receivable',
              collected: false,
            },
            ...prev.receivables,
          ],
        }));
        const nextOwed = snapshot.owedToMeCents + action.amountCents;
        setQuickLogImpactHtml(
          `Recorded <strong>${formatAmt(action.amountCents)}</strong> lent to <strong>${action.person}</strong> (debited from ${primary.institutionName}). Total owed to you is now <strong>${formatAmt(nextOwed)}</strong>.`,
        );
        showToast(`Logged ${formatAmt(action.amountCents)} lent to ${action.person}`);
        return;
      }

      if (action.kind === 'bill_settlement') {
        const hintLower = action.billHint.toLowerCase();
        const bill =
          state.bills.find(
            (b) =>
              b.lastPaidMonth !== state.activeMonth &&
              b.name.toLowerCase().includes(hintLower.split(' ')[0]),
          ) ?? state.bills.find((b) => b.lastPaidMonth !== state.activeMonth);
        if (bill) {
          markBillPaid(bill.id);
          const remBills = Math.max(0, snapshot.unpaidBillsCents - bill.amountCents);
          setQuickLogImpactHtml(
            `Settled <strong>${bill.name}</strong> (${formatAmt(bill.amountCents)}). Remaining unpaid bills for this month dropped to <strong>${formatAmt(remBills)}</strong>.`,
          );
          return;
        }
      }

      if (action.kind === 'transaction') {
        const targetAcc =
          (action.accountHint &&
            state.accounts.find(
              (a) =>
                a.bankKey === action.accountHint ||
                a.institutionName.toLowerCase().includes(action.accountHint!),
            )) ||
          state.accounts[0];

        addTransaction({
          type: action.type,
          merchant: action.merchant,
          amountCents: action.amountCents,
          categoryName: action.categoryName,
          accountId: targetAcc.id,
        });

        const bud = snapshot.budgetStatus.find((b) => b.categoryName === action.categoryName);
        if (bud && action.type === 'expense') {
          const newSpent = bud.spentCents + action.amountCents;
          const pct = bud.limitCents > 0 ? Math.round((newSpent / bud.limitCents) * 100) : 0;
          setQuickLogImpactHtml(
            `Logged <strong>${formatAmt(action.amountCents)}</strong> under <strong>${action.categoryName}</strong> (${targetAcc.institutionName}). You are now at <strong>${pct}%</strong> of your ${action.categoryName} cap.`,
          );
        } else {
          const delta = action.type === 'income' ? action.amountCents : -action.amountCents;
          setQuickLogImpactHtml(
            `Logged <strong>${formatAmt(action.amountCents)}</strong> on ${targetAcc.institutionName}. Projected month-end cash is now <strong>${formatAmt(snapshot.endOfMonthProjectedCents + delta)}</strong>.`,
          );
        }
      }
    },
    [
      state.accounts,
      state.bills,
      state.activeMonth,
      snapshot,
      formatAmt,
      showToast,
      transferBetweenAccounts,
      markBillPaid,
      addTransaction,
    ],
  );

  const updateBudgetLimit = useCallback((budgetId: string, limitCents: number) => {
    setState((prev) => ({
      ...prev,
      budgets: prev.budgets.map((b) => (b.id === budgetId ? { ...b, limitCents } : b)),
    }));
  }, []);

  const copyPreviousMonthBudgets = useCallback(() => {
    setState((prev) => {
      const [yStr, mStr] = prev.activeMonth.split('-');
      const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 2, 1));
      const prevMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const source = prev.budgets.filter((b) => b.month === prevMonth);
      if (source.length === 0) return prev;
      const sourceByCat = new Map(source.map((b) => [b.categoryId, b.limitCents]));
      return {
        ...prev,
        budgets: prev.budgets.map((b) =>
          b.month === prev.activeMonth && sourceByCat.has(b.categoryId)
            ? { ...b, limitCents: sourceByCat.get(b.categoryId)! }
            : b,
        ),
      };
    });
    showToast('Copied budget limits from previous month');
  }, [showToast]);

  const contributeGoal = useCallback(
    (goalId: string, amountCents: number) => {
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId
            ? { ...g, currentCents: Math.min(g.targetCents, g.currentCents + amountCents) }
            : g,
        ),
      }));
      showToast(`Allocated ${formatAmt(amountCents, { compact: true })} to goal`);
    },
    [formatAmt, showToast],
  );

  const payInstallment = useCallback(
    (installmentId: string) => {
      const target = state.installments.find((i) => i.id === installmentId);
      if (!target || target.lastPaidMonth === state.activeMonth) return;
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const inst = prev.installments.find((i) => i.id === installmentId);
        if (!inst) return prev;
        const nextPaidMonths = Math.min(inst.totalMonths, inst.paidMonths + 1);
        const newTx: Transaction = {
          id: `inst-${Date.now()}`,
          accountId: inst.accountId,
          categoryId: 'cat-debt',
          categoryName: 'Debt Payment',
          type: 'expense',
          bucket: 'needs',
          amountCents: inst.monthlyCents,
          merchant: `${inst.name} (${nextPaidMonths}/${inst.totalMonths})`,
          occurredOn: `${prev.activeMonth}-${String(prev.dayOfMonth).padStart(2, '0')}`,
          isRecurring: true,
          source: 'installment',
          status: 'Cleared',
        };
        return {
          ...prev,
          installments: prev.installments.map((i) =>
            i.id === installmentId
              ? { ...i, paidMonths: nextPaidMonths, lastPaidMonth: prev.activeMonth }
              : i,
          ),
          accounts: prev.accounts.map((a) =>
            a.id === inst.accountId
              ? { ...a, balanceCents: a.balanceCents - inst.monthlyCents, lastSyncedAt: nowIso }
              : a,
          ),
          transactions: [newTx, ...prev.transactions],
        };
      });
      showToast(`Settled installment for ${target.name}`);
    },
    [state.installments, state.activeMonth, showToast],
  );

  const collectReceivable = useCallback(
    (receivableId: string) => {
      const target = state.receivables.find((r) => r.id === receivableId);
      if (!target || target.collected) return;
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const rec = prev.receivables.find((r) => r.id === receivableId);
        if (!rec || rec.collected) return prev;
        const primary = prev.accounts[0];
        const newTx: Transaction = {
          id: `col-${Date.now()}`,
          accountId: primary.id,
          categoryId: 'cat-salary',
          categoryName: 'Salary',
          type: 'income',
          bucket: 'income',
          amountCents: rec.amountCents,
          merchant: `Collection — ${rec.person}`,
          occurredOn: `${prev.activeMonth}-${String(prev.dayOfMonth).padStart(2, '0')}`,
          isRecurring: false,
          source: 'collection',
          status: 'Cleared',
        };
        return {
          ...prev,
          receivables: prev.receivables.map((r) =>
            r.id === receivableId ? { ...r, collected: true } : r,
          ),
          accounts: prev.accounts.map((a) =>
            a.id === primary.id
              ? { ...a, balanceCents: a.balanceCents + rec.amountCents, lastSyncedAt: nowIso }
              : a,
          ),
          transactions: [newTx, ...prev.transactions],
        };
      });
      showToast(`Collected ${formatAmt(target.amountCents)} from ${target.person}`);
    },
    [state.receivables, formatAmt, showToast],
  );

  const addDebt = useCallback(
    (input: Omit<Debt, 'id'>) => {
      setState((prev) => ({
        ...prev,
        debts: [...prev.debts, { ...input, id: `debt-${Date.now()}` }],
      }));
      showToast(`Added debt account "${input.name}"`);
    },
    [showToast],
  );

  const sendCoachMessage = useCallback(
    async (prompt: string) => {
      const trimmed = prompt.trim();
      if (!trimmed) return;

      const userMsg: CoachMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, messages: [...prev.messages, userMsg] }));
      setIsCoachThinking(true);

      try {
        const reply = await requestCoachResponse({
          prompt: trimmed,
          snapshot,
          state,
          conversationId,
          useLiveSupabase: mode === 'supabase',
        });
        if (reply.conversationId) {
          setConversationId(reply.conversationId);
        }
        const assistantMsg: CoachMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply.content,
          citations: reply.citations,
          modelUsed: reply.modelUsed,
          createdAt: new Date().toISOString(),
        };
        setState((prev) => ({ ...prev, messages: [...prev.messages, assistantMsg] }));
      } finally {
        setIsCoachThinking(false);
      }
    },
    [snapshot, state, conversationId, mode],
  );

  const openCoachDrawer = useCallback(
    (prefillPrompt?: string) => {
      setCoachDrawerOpen(true);
      if (prefillPrompt) {
        void sendCoachMessage(prefillPrompt);
      }
    },
    [sendCoachMessage],
  );

  const closeCoachDrawer = useCallback(() => setCoachDrawerOpen(false), []);

  const refreshInsights = useCallback(() => {
    setState((prev) => {
      const { insights, plans } = computeInsightsAndPlans(prev);
      return { ...prev, insights, actionPlans: plans };
    });
    showToast('Insights refreshed from live ledger');
  }, [showToast]);

  const updateInsightStatus = useCallback((id: string, status: 'applied' | 'dismissed') => {
    setState((prev) => ({
      ...prev,
      insights: prev.insights.map((ins) => (ins.id === id ? { ...ins, status } : ins)),
    }));
  }, []);

  const generatePlan = useCallback(
    (planType: ActionPlan['planType']) => {
      const plan = buildActionPlan(planType, snapshot, state.debts);
      setState((prev) => ({
        ...prev,
        actionPlans: [
          plan,
          ...prev.actionPlans.filter((p) => p.planType !== planType),
        ],
      }));
      showToast(`Generated ${plan.title}`);
    },
    [snapshot, state.debts, showToast],
  );

  const applyBudgetPlan = useCallback(
    (planId: string) => {
      setState((prev) => {
        const plan = prev.actionPlans.find((p) => p.id === planId);
        if (!plan?.proposedBudgets) return prev;
        const proposedMap = new Map(
          plan.proposedBudgets.map((pb) => [pb.categoryId, pb.limitCents]),
        );
        return {
          ...prev,
          budgets: prev.budgets.map((b) =>
            b.month === prev.activeMonth && proposedMap.has(b.categoryId)
              ? { ...b, limitCents: proposedMap.get(b.categoryId)! }
              : b,
          ),
          actionPlans: prev.actionPlans.map((p) =>
            p.id === planId ? { ...p, status: 'applied' } : p,
          ),
        };
      });
      showToast('Applied recommended budget caps to this month');
    },
    [showToast],
  );

  const togglePlanStep = useCallback((planId: string, stepId: string) => {
    setState((prev) => ({
      ...prev,
      actionPlans: prev.actionPlans.map((p) =>
        p.id === planId
          ? {
              ...p,
              steps: p.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)),
            }
          : p,
      ),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = resetSandboxState();
    const { insights, plans } = computeInsightsAndPlans(fresh);
    setState({ ...fresh, insights, actionPlans: plans });
    setCarouselIndex(0);
    setSelectedAccountId(fresh.accounts[0]?.id ?? 'acc1');
    showToast('Reset demo accounts, bills, and ledger');
  }, [showToast]);

  const signOut = useCallback(async () => {
    await signOutFromSupabase();
    setMode('sandbox');
    setUserEmail(null);
    showToast('Switched to Local Sandbox Mode');
  }, [showToast]);

  const value: FinanceContextValue = {
    state,
    snapshot,
    recurringCharges,
    activeTab,
    setActiveTab,
    theme,
    setTheme,
    toggleTheme,
    carouselIndex,
    selectedAccountId,
    rotateCarousel,
    selectBankCard,
    formatAmt,
    mode,
    userEmail,
    authModalOpen,
    setAuthModalOpen,
    signOut,
    coachDrawerOpen,
    openCoachDrawer,
    closeCoachDrawer,
    alertsDrawerOpen,
    setAlertsDrawerOpen,
    connectBankOpen,
    setConnectBankOpen,
    scheduleBillOpen,
    setScheduleBillOpen,
    addTxOpen,
    setAddTxOpen,
    csvImportOpen,
    setCsvImportOpen,
    txFilterAccountId,
    setTxFilterAccountId,
    quickLogImpactHtml,
    dismissQuickLogImpact: () => setQuickLogImpactHtml(null),
    runQuickLogCommand,
    toastMessage,
    showToast,
    setCurrency,
    updateProfile,
    setActiveMonth,
    reconcileAccounts,
    addVirtualAccount,
    transferBetweenAccounts,
    addMonthlyBill,
    markBillPaid,
    dismissAlert,
    addTransaction,
    importCsvTransactions,
    updateBudgetLimit,
    copyPreviousMonthBudgets,
    contributeGoal,
    payInstallment,
    collectReceivable,
    addDebt,
    isCoachThinking,
    sendCoachMessage,
    refreshInsights,
    updateInsightStatus,
    generatePlan,
    applyBudgetPlan,
    togglePlanStep,
    resetDemoData,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
