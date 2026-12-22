import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { BANK_CATALOG, createEmptyUserState, type VerdantStoreState } from '../data/seedData';
import type { LegalPolicyKey } from '../data/legalPolicies';
import {
  convertCurrencyCentsToUsdBaseCents,
  formatMoney,
  refreshExchangeRatesIfStale,
  type FormatMoneyOptions,
} from '../engine/currency';
import {
  buildActionPlan,
  computeFinancialSnapshot,
  detectRecurringCharges,
  evaluateAffordability,
} from '../engine/financeEngine';
import { parseCoachAction } from '../engine/coachActions';
import { parseQuickLogInput } from '../engine/quickLogParser';
import { applyGmailExpenses, type GmailExpenseImport } from '../engine/gmailTransactions';
import type {
  ActionPlan,
  AffordabilityResult,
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
import {
  deleteUserAccount,
  getCurrentAuthUser,
  resetUserPassword,
  signInUser,
  signOutUser,
  signUpUser,
  subscribeAuthChanges,
  type AuthUser,
} from '../services/authService';
import {
  computeInsightsAndPlans,
  fetchCoachStatus,
  loadUserState,
  requestCoachResponse,
  saveUserState,
  type CoachQuotaStatus,
} from '../services/financeService';
import {
  LegacySnapshotSelectionRequiredError,
  loadNeonUserState,
  saveNeonUserState,
  type LegacySnapshotChoice,
} from '../services/neonFinanceService';

export type NavTab = 'home' | 'accounts' | 'ledger' | 'archive' | 'budgets' | 'goals' | 'coach' | 'settings';
export type ThemeMode = 'light' | 'dark';

interface FinanceContextValue {
  state: VerdantStoreState;
  snapshot: FinancialSnapshot;
  recurringCharges: RecurringCharge[];
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: (e?: ReactMouseEvent<HTMLElement>) => void;
  hideBalances: boolean;
  toggleHideBalances: () => void;
  carouselIndex: number;
  selectedAccountId: string;
  rotateCarousel: (dir: -1 | 1) => void;
  selectBankCard: (accountId: string) => void;
  formatAmt: (cents: number, opts?: FormatMoneyOptions) => string;

  // Auth & Privacy Isolation
  authLoading: boolean;
  authUser: AuthUser | null;
  legacyImportEmail: string | null;
  legacyImportSnapshots: LegacySnapshotChoice[] | null;
  chooseLegacyImportSnapshot: (storageKey: string) => Promise<{ error?: string }>;
  cancelLegacyImport: () => Promise<void>;
  mode: 'neon' | 'local';
  userEmail: string | null;
  signIn: (input: { email: string; password: string }) => Promise<{ error?: string }>;
  signUp: (input: {
    email: string;
    password: string;
    displayName: string;
    legalVersion: string;
  }) => Promise<{ error?: string; success?: boolean }>;
  resetPassword: (input: {
    email: string;
    newPassword?: string;
  }) => Promise<{ message?: string; error?: string }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ error?: string; warning?: string }>;

  // Legal Center Modal
  legalModalTab: LegalPolicyKey | null;
  legalConsentAccepted: boolean;
  setLegalConsentAccepted: (accepted: boolean) => void;
  openLegalModal: (tab: LegalPolicyKey) => void;
  closeLegalModal: () => void;

  // Talking AI Onboarding Guide
  guideOpen: boolean;
  startGuide: () => void;
  closeGuide: (markCompleted?: boolean) => void;

  // Drawers & Modals
  coachDrawerOpen: boolean;
  openCoachDrawer: (prefillPrompt?: string) => void;
  closeCoachDrawer: () => void;
  alertsDrawerOpen: boolean;
  setAlertsDrawerOpen: (open: boolean) => void;
  connectBankOpen: boolean;
  setConnectBankOpen: (open: boolean) => void;
  editingAccountId: string | null;
  setEditingAccountId: (id: string | null) => void;
  scheduleBillOpen: boolean;
  setScheduleBillOpen: (open: boolean) => void;
  addTxOpen: boolean;
  setAddTxOpen: (open: boolean) => void;
  csvImportOpen: boolean;
  setCsvImportOpen: (open: boolean) => void;
  paydaySplitOpen: boolean;
  setPaydaySplitOpen: (open: boolean) => void;

  // Ledger filtering
  txFilterAccountId: string;
  setTxFilterAccountId: (id: string) => void;

  // Quick Log & Instant Impact
  quickLogImpactHtml: string | null;
  dismissQuickLogImpact: () => void;
  quickLogAffordability: AffordabilityResult | null;
  dismissQuickLogAffordability: () => void;
  runQuickLogCommand: (raw: string) => void;

  // Toast
  toastMessage: string | null;
  toastUndo: { label: string; onUndo: () => void } | null;
  dismissToast: () => void;
  showToast: (msg: string, undo?: { label?: string; onUndo: () => void }) => void;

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
    currency?: CurrencyCode;
    last4: string;
    balanceCents: number;
  }) => void;
  updateVirtualAccount: (
    accountId: string,
    patch: {
      accountName: string;
      accountType: VirtualAccount['accountType'];
      currency?: CurrencyCode;
      last4: string;
      balanceCents: number;
    },
  ) => void;
  removeVirtualAccount: (accountId: string) => void;
  splitPaydayDeposit: (input: {
    label: string;
    currency: CurrencyCode;
    allocations: Array<{ accountId: string; amountUsdCents: number }>;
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
  archiveTransaction: (transactionId: string) => void;
  restoreTransaction: (transactionId: string) => void;
  deleteTransactionPermanently: (transactionId: string) => void;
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
  importGmailTransactions: (
    rows: GmailExpenseImport[],
  ) => number;
  addBudget: (input: {
    categoryName: string;
    bucket: 'needs' | 'wants';
    limitCents: number;
  }) => void;
  removeBudget: (budgetId: string) => void;
  updateBudgetLimit: (budgetId: string, limitCents: number) => void;
  copyPreviousMonthBudgets: () => void;
  contributeGoal: (goalId: string, amountCents: number) => void;
  payInstallment: (installmentId: string) => void;
  collectReceivable: (receivableId: string) => void;
  addDebt: (input: Omit<Debt, 'id'>) => void;
  removeDebt: (debtId: string) => void;

  // AI Coach & Plans
  isCoachThinking: boolean;
  coachQuota: CoachQuotaStatus | null;
  updateCoachQuota: (quota: CoachQuotaStatus) => void;
  sendCoachMessage: (prompt: string) => Promise<void>;
  refreshInsights: () => void;
  updateInsightStatus: (id: string, status: 'applied' | 'dismissed') => void;
  generatePlan: (planType: ActionPlan['planType']) => void;
  applyBudgetPlan: (planId: string) => void;
  togglePlanStep: (planId: string, stepId: string) => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function blankState(): VerdantStoreState {
  return createEmptyUserState({ id: '', displayName: 'Member' });
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [pendingLegacyImport, setPendingLegacyImport] = useState<{
    user: AuthUser;
    snapshots: LegacySnapshotChoice[];
  } | null>(null);
  const [state, setState] = useState<VerdantStoreState>(blankState);
  const [stateReadyForUserId, setStateReadyForUserId] = useState<string | null>(null);
  const persistenceFailureNotified = useRef(false);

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

  const toggleTheme = useCallback(
    (e?: ReactMouseEvent<HTMLElement>) => {
      const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
      if (typeof document === 'undefined' || typeof window === 'undefined') {
        setThemeState(next);
        return;
      }

      const prefersReducedMotion =
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      if (prefersReducedMotion) {
        setThemeState(next);
        return;
      }

      const rect = e?.currentTarget?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 44;
      const y = rect ? rect.top + rect.height / 2 : 28;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );

      const applyThemeNow = () => {
        flushSync(() => {
          setThemeState(next);
        });
        document.documentElement.dataset.theme = next;
      };

      const docWithVT = document as Document & {
        startViewTransition?: (cb: () => void) => {
          ready: Promise<void>;
          finished: Promise<void>;
        };
      };

      if (typeof docWithVT.startViewTransition === 'function') {
        document.documentElement.classList.add('theme-wiping');
        const transition = docWithVT.startViewTransition.call(document, applyThemeNow);
        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 480,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              },
            );
          })
          .catch(() => undefined);
        transition.finished
          .finally(() => {
            document.documentElement.classList.remove('theme-wiping');
          })
          .catch(() => undefined);
        return;
      }

      if (typeof Element.prototype.animate === 'function') {
        const overlay = document.createElement('div');
        overlay.className = 'theme-wipe-fallback';
        overlay.style.backgroundColor = next === 'dark' ? '#0C1116' : '#F4F1EA';
        document.body.appendChild(overlay);
        const sweep = overlay.animate(
          {
            clipPath: ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'],
          },
          {
            duration: 240,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards',
          },
        );
        sweep.finished
          .then(() => {
            applyThemeNow();
            return overlay.animate(
              { opacity: [1, 0] },
              { duration: 200, easing: 'ease-out', fill: 'forwards' },
            ).finished;
          })
          .catch(() => {
            setThemeState(next);
          })
          .finally(() => {
            overlay.remove();
          });
        return;
      }

      setThemeState(next);
    },
    [theme],
  );

  const [carouselIndex, setCarouselIndex] = useState(0);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [txFilterAccountId, setTxFilterAccountId] = useState<string>('All');
  const [conversationId, setConversationId] = useState<string | null>(null);

  // Legal Center & Consent
  const [legalModalTab, setLegalModalTab] = useState<LegalPolicyKey | null>(null);
  const [legalConsentAccepted, setLegalConsentAccepted] = useState(false);

  // Talking AI Onboarding Guide
  const [guideOpen, setGuideOpen] = useState(false);

  // Drawers & Modals
  const [coachDrawerOpen, setCoachDrawerOpen] = useState(false);
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState(false);
  const [connectBankOpen, setConnectBankOpen] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [scheduleBillOpen, setScheduleBillOpen] = useState(false);
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [paydaySplitOpen, setPaydaySplitOpen] = useState(false);

  const [quickLogImpactHtml, setQuickLogImpactHtml] = useState<string | null>(null);
  const [quickLogAffordability, setQuickLogAffordability] = useState<AffordabilityResult | null>(
    null,
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastUndo, setToastUndo] = useState<{ label: string; onUndo: () => void } | null>(null);
  const [hideBalances, setHideBalances] = useState<boolean>(() => {
    try {
      return localStorage.getItem('verdant_hide_balances_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [fxTick, setFxTick] = useState(0);
  const [isCoachThinking, setIsCoachThinking] = useState(false);
  const [coachQuota, setCoachQuota] = useState<CoachQuotaStatus | null>(null);

  const toggleHideBalances = useCallback(() => {
    setHideBalances((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('verdant_hide_balances_v1', String(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let active = true;
    void refreshExchangeRatesIfStale().then((updated) => {
      if (active && updated) setFxTick((n) => n + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authUser) return;
    let active = true;
    void fetchCoachStatus().then((status) => {
      if (active && status?.quota) {
        setCoachQuota(status.quota);
      }
    });
    return () => {
      active = false;
    };
  }, [authUser]);

  const dismissToast = useCallback(() => {
    setToastMessage(null);
    setToastUndo(null);
  }, []);

  const showToast = useCallback((msg: string, undo?: { label?: string; onUndo: () => void }) => {
    setToastMessage(msg);
    setToastUndo(undo ? { label: undo.label ?? 'Undo', onUndo: undo.onUndo } : null);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const duration = toastUndo ? 6000 : 3200;
    const t = window.setTimeout(() => {
      setToastMessage(null);
      setToastUndo(null);
    }, duration);
    return () => window.clearTimeout(t);
  }, [toastMessage, toastUndo]);

  const hydrateUserWorkspace = useCallback(async (
    user: AuthUser,
    selectedLegacyStorageKey?: string,
  ) => {
    const profileSeed: Partial<UserProfile> = {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      legalAcceptedAt: user.legalAcceptedAt,
      legalVersion: user.legalVersion,
    };

    let loaded: VerdantStoreState;
    if (user.provider === 'neon') {
      const result = await loadNeonUserState(user.id, profileSeed, selectedLegacyStorageKey);
      loaded = result.state;
      if (result.importedLegacy) {
        showToast('Your saved finance data was securely imported to your new account.');
      }
    } else {
      loaded = loadUserState(user.id, profileSeed);
    }

    const now = new Date();
    const year = now.getFullYear();
    const monthIdx = now.getMonth();
    const datedLoaded: VerdantStoreState = {
      ...loaded,
      activeMonth: `${year}-${String(monthIdx + 1).padStart(2, '0')}`,
      dayOfMonth: now.getDate(),
      daysInMonth: new Date(year, monthIdx + 1, 0).getDate(),
    };

    const { insights, plans } = computeInsightsAndPlans(datedLoaded);
    const hydrated: VerdantStoreState = {
      ...datedLoaded,
      insights: datedLoaded.insights.length > 0 ? datedLoaded.insights : insights,
      actionPlans: datedLoaded.actionPlans.length > 0 ? datedLoaded.actionPlans : plans,
    };

    setState(hydrated);
    setStateReadyForUserId(user.id);
    setCarouselIndex(0);
    setSelectedAccountId(hydrated.accounts[0]?.id ?? '');
    setTxFilterAccountId('All');
    setQuickLogImpactHtml(null);
    setConversationId(null);
    setGuideOpen(!hydrated.profile.onboardingCompleted);
  }, [showToast]);

  const resetSessionUi = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
    setAuthUser(null);
    setPendingLegacyImport(null);
    setStateReadyForUserId(null);
    setState(blankState());
    setSelectedAccountId('');
    setCarouselIndex(0);
    setTxFilterAccountId('All');
    setActiveTab('home');
    setGuideOpen(false);
    setCoachDrawerOpen(false);
    setAlertsDrawerOpen(false);
    setConnectBankOpen(false);
    setEditingAccountId(null);
    setScheduleBillOpen(false);
    setAddTxOpen(false);
    setCsvImportOpen(false);
    setQuickLogImpactHtml(null);
    setConversationId(null);
    setLegalConsentAccepted(false);
  }, []);

  // Resolve the initial auth session and monitor account changes.
  useEffect(() => {
    let active = true;
    getCurrentAuthUser()
      .then(async (user) => {
        if (!active) return;
        if (user) {
          try {
            await hydrateUserWorkspace(user);
            if (active) setAuthUser(user);
          } catch (error) {
            if (!(error instanceof LegacySnapshotSelectionRequiredError)) throw error;
            if (active) {
              setPendingLegacyImport({ user, snapshots: error.snapshots });
            }
          }
        }
        if (active) setAuthLoading(false);
      })
      .catch((error: unknown) => {
        console.error('Unable to initialize the sign-in session', error);
        if (active) {
          showToast('Could not reach the account service. Check your connection and try again.');
          setAuthLoading(false);
        }
      });

    const unsubscribe = subscribeAuthChanges((nextUser) => {
      if (!active) return;
      if (!nextUser) {
        resetSessionUi();
      } else {
        void hydrateUserWorkspace(nextUser)
          .then(() => setAuthUser(nextUser))
          .catch((error: unknown) => {
            console.error('Unable to load the signed-in finance workspace', error);
            resetSessionUi();
            showToast('Could not load your finance data. Check your connection and sign in again.');
          });
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [hydrateUserWorkspace, resetSessionUi, showToast]);

  // Persist user data STRICTLY under the signed-in user's isolated key
  useEffect(() => {
    if (!authUser || stateReadyForUserId !== authUser.id) return;
    saveUserState(authUser.id, state);
  }, [authUser, stateReadyForUserId, state]);

  useEffect(() => {
    if (
      authUser?.provider !== 'neon' ||
      stateReadyForUserId !== authUser.id
    ) return;
    const timeoutId = window.setTimeout(() => {
      void saveNeonUserState(state)
        .then(() => {
          persistenceFailureNotified.current = false;
        })
        .catch((error: unknown) => {
          console.error('Unable to save finance data to Neon', error);
          if (!persistenceFailureNotified.current) {
            persistenceFailureNotified.current = true;
            showToast('Your changes are saved in this browser but could not sync to Neon.');
          }
        });
    }, 500);
    return () => window.clearTimeout(timeoutId);
  }, [authUser, state, stateReadyForUserId, showToast]);

  const signIn = useCallback(
    async (input: { email: string; password: string }) => {
      const res = await signInUser(input);
      if (res.error || !res.user) return { error: res.error ?? 'Sign in failed.' };
      try {
        await hydrateUserWorkspace(res.user);
        setPendingLegacyImport(null);
        setAuthUser(res.user);
        showToast(`Welcome back, ${res.user.displayName}`);
        return {};
      } catch (error) {
        if (error instanceof LegacySnapshotSelectionRequiredError) {
          setPendingLegacyImport({ user: res.user, snapshots: error.snapshots });
          return {};
        }
        throw error;
      }
    },
    [hydrateUserWorkspace, showToast],
  );

  const chooseLegacyImportSnapshot = useCallback(async (storageKey: string) => {
    if (!pendingLegacyImport) return { error: 'Your saved finance backups are no longer available. Sign in again.' };
    try {
      await hydrateUserWorkspace(pendingLegacyImport.user, storageKey);
      setAuthUser(pendingLegacyImport.user);
      setPendingLegacyImport(null);
      showToast('Your selected browser backup was imported. Other backups remain unchanged.');
      return {};
    } catch (error) {
      if (error instanceof LegacySnapshotSelectionRequiredError) {
        setPendingLegacyImport({ user: pendingLegacyImport.user, snapshots: error.snapshots });
      }
      return {
        error: error instanceof Error ? error.message : 'Unable to import that browser backup.',
      };
    }
  }, [hydrateUserWorkspace, pendingLegacyImport, showToast]);

  const signUp = useCallback(
    async (input: {
      email: string;
      password: string;
      displayName: string;
      legalVersion: string;
    }) => {
      const res = await signUpUser(input);
      if (res.error) return { error: res.error };
      if (res.user) {
        try {
          await hydrateUserWorkspace(res.user);
          setPendingLegacyImport(null);
          setAuthUser(res.user);
          showToast('Private account created! Starting your AI guide...');
          return { success: true };
        } catch (error) {
          if (error instanceof LegacySnapshotSelectionRequiredError) {
            setPendingLegacyImport({ user: res.user, snapshots: error.snapshots });
            return { success: true };
          }
          throw error;
        }
      }
      return { error: 'The signup request did not return an account. Please try again.' };
    },
    [hydrateUserWorkspace, showToast],
  );

  const resetPassword = useCallback(
    async (input: { email: string; newPassword?: string }) => resetUserPassword(input),
    [],
  );

  const signOut = useCallback(async () => {
    await signOutUser();
    resetSessionUi();
    showToast('Signed out securely');
  }, [resetSessionUi, showToast]);

  const deleteAccount = useCallback(async () => {
    if (!authUser) return { error: 'No active account.' };
    const res = await deleteUserAccount(authUser);
    if (res.error) return res;
    resetSessionUi();
    showToast('Your account and all private data have been deleted');
    return { warning: res.warning };
  }, [authUser, resetSessionUi, showToast]);

  const openLegalModal = useCallback((tab: LegalPolicyKey) => {
    setLegalModalTab(tab);
  }, []);

  const closeLegalModal = useCallback(() => {
    setLegalModalTab(null);
  }, []);

  const startGuide = useCallback(() => {
    setGuideOpen(true);
  }, []);

  const closeGuide = useCallback(
    (markCompleted = true) => {
      setGuideOpen(false);
      if (markCompleted && authUser) {
        setState((prev) => {
          const nextProfile = { ...prev.profile, onboardingCompleted: true };
          return { ...prev, profile: nextProfile };
        });
      }
    },
    [authUser],
  );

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
    (cents: number, opts?: FormatMoneyOptions) => {
      if (hideBalances) return '••••••';
      void fxTick;
      return formatMoney(cents, state.profile.currency, opts);
    },
    [state.profile.currency, hideBalances, fxTick],
  );

  const rotateCarousel = useCallback(
    (dir: -1 | 1) => {
      if (state.accounts.length === 0) return;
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
      setState((prev) => {
        const nextProfile = { ...prev.profile, currency };
        return { ...prev, profile: nextProfile };
      });
      showToast(`Switched display currency to ${currency}`);
    },
    [showToast],
  );

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => {
        const nextProfile = { ...prev.profile, ...patch };
        return { ...prev, profile: nextProfile };
      });
      showToast('Settings saved');
    },
    [showToast],
  );

  const setActiveMonth = useCallback((month: string) => {
    setState((prev) => ({ ...prev, activeMonth: month }));
  }, []);

  const reconcileAccounts = useCallback(() => {
    if (state.accounts.length === 0) {
      showToast('Connect your first bank or wallet account to sync balances');
      setConnectBankOpen(true);
      return;
    }
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => ({ ...a, lastSyncedAt: nowIso })),
    }));
    showToast('All bank balances refreshed');
  }, [state.accounts.length, showToast]);

  const addVirtualAccount = useCallback(
    (input: {
      bankKey: BankKey;
      institutionName: string;
      accountName: string;
      accountType: VirtualAccount['accountType'];
      currency?: CurrencyCode;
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
        currency: input.currency,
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
      showToast(`Connected ${input.institutionName} card (•••• ${newAcc.last4})`);
    },
    [showToast],
  );

  const updateVirtualAccount = useCallback(
    (
      accountId: string,
      patch: {
        accountName: string;
        accountType: VirtualAccount['accountType'];
        currency?: CurrencyCode;
        last4: string;
        balanceCents: number;
      },
    ) => {
      const nowIso = new Date().toISOString();
      const normalizedLast4 = patch.last4.trim().padStart(4, '0').slice(-4);
      const nextName = patch.accountName.trim() || 'Account';

      setState((prev) => {
        const prevAcc = prev.accounts.find((a) => a.id === accountId);
        const nextBalance =
          patch.accountType === 'credit'
            ? -Math.abs(patch.balanceCents)
            : patch.balanceCents;

        const nextAccounts = prev.accounts.map((a) => {
          if (a.id !== accountId) return a;
          return {
            ...a,
            accountName: nextName,
            accountType: patch.accountType,
            currency: patch.currency ?? a.currency,
            last4: normalizedLast4,
            balanceCents: nextBalance,
            creditLimitCents:
              patch.accountType === 'credit' ? (a.creditLimitCents ?? 1000000) : undefined,
            lastSyncedAt: nowIso,
          };
        });

        let nextTransactions = prev.transactions;
        if (prevAcc && prevAcc.accountType !== 'credit' && patch.accountType !== 'credit') {
          const delta = nextBalance - prevAcc.balanceCents;
          if (Math.abs(delta) >= 0.005) {
            const isIncome = delta > 0;
            const adjustmentTx: Transaction = {
              id: `tx-adj-${Date.now()}`,
              accountId,
              categoryId: isIncome ? 'cat-income' : 'cat-shopping',
              categoryName: 'Balance Adjustment',
              type: isIncome ? 'income' : 'expense',
              bucket: isIncome ? 'income' : 'wants',
              amountCents: Math.abs(delta),
              merchant: `${nextName} Balance Adjustment`,
              occurredOn: `${prev.activeMonth}-${String(prev.dayOfMonth).padStart(2, '0')}`,
              isRecurring: false,
              source: 'manual',
              status: 'Cleared',
            };
            nextTransactions = [adjustmentTx, ...prev.transactions];
          }
        }

        const nextState = {
          ...prev,
          accounts: nextAccounts,
          transactions: nextTransactions,
        };
        const { insights, plans } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights, actionPlans: plans };
      });
      showToast(`Updated "${nextName}"`);
    },
    [showToast],
  );

  const removeVirtualAccount = useCallback(
    (accountId: string) => {
      const removedIndex = state.accounts.findIndex((a) => a.id === accountId);
      const removed = removedIndex >= 0 ? state.accounts[removedIndex] : null;
      const removedTransactions = state.transactions.filter((t) => t.accountId === accountId);
      const removedBills = state.bills.filter((b) => b.accountId === accountId);
      const removedInstallments = state.installments.filter((i) => i.accountId === accountId);
      const removedExpectedIncome = state.expectedIncome.filter((inc) => inc.accountId === accountId);
      const remaining = state.accounts.filter((a) => a.id !== accountId);

      setState((prev) => {
        const nextAccounts = prev.accounts.filter((a) => a.id !== accountId);
        const nextTransactions = prev.transactions.filter((t) => t.accountId !== accountId);
        const nextBills = prev.bills.filter((b) => b.accountId !== accountId);
        const nextInstallments = prev.installments.filter((i) => i.accountId !== accountId);
        const nextExpectedIncome = prev.expectedIncome.filter((inc) => inc.accountId !== accountId);
        const nextState = {
          ...prev,
          accounts: nextAccounts,
          transactions: nextTransactions,
          bills: nextBills,
          installments: nextInstallments,
          expectedIncome: nextExpectedIncome,
        };
        const { insights, plans } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights, actionPlans: plans };
      });
      setCarouselIndex(0);
      setSelectedAccountId((prevId) => (prevId === accountId ? (remaining[0]?.id ?? '') : prevId));
      setTxFilterAccountId((prevFilter) => (prevFilter === accountId ? 'All' : prevFilter));
      setEditingAccountId((prevEdit) => (prevEdit === accountId ? null : prevEdit));
      showToast(
        'Removed bank account',
        removed
          ? {
              label: 'Undo',
              onUndo: () => {
                setState((prev) => {
                  if (prev.accounts.some((a) => a.id === removed.id)) return prev;
                  const nextAccounts = [...prev.accounts];
                  const insertAt = Math.min(Math.max(0, removedIndex), nextAccounts.length);
                  nextAccounts.splice(insertAt, 0, removed);

                  const mergeById = <T extends { id: string }>(current: T[], restored: T[]): T[] => {
                    const seen = new Set(current.map((item) => item.id));
                    return [...restored.filter((item) => !seen.has(item.id)), ...current];
                  };

                  const nextState = {
                    ...prev,
                    accounts: nextAccounts,
                    transactions: mergeById(prev.transactions, removedTransactions),
                    bills: mergeById(prev.bills, removedBills),
                    installments: mergeById(prev.installments, removedInstallments),
                    expectedIncome: mergeById(prev.expectedIncome, removedExpectedIncome),
                  };
                  const { insights, plans } = computeInsightsAndPlans(nextState);
                  return { ...nextState, insights, actionPlans: plans };
                });
                setSelectedAccountId(removed.id);
              },
            }
          : undefined,
      );
    },
    [
      state.accounts,
      state.transactions,
      state.bills,
      state.installments,
      state.expectedIncome,
      showToast,
    ],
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
      if (state.accounts.length === 0) {
        showToast('Connect a bank or wallet account first');
        setConnectBankOpen(true);
        return;
      }
      const nowIso = new Date().toISOString();

      setState((prev) => {
        const bill = prev.bills.find((b) => b.id === billId);
        if (!bill || bill.lastPaidMonth === prev.activeMonth) return prev;
        const acc = prev.accounts.find((a) => a.id === bill.accountId) ?? prev.accounts[0];
        if (!acc) return prev;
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
    [state.bills, state.activeMonth, state.accounts.length, formatAmt, showToast],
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
      if (state.accounts.length === 0) {
        showToast('Connect a bank or wallet account first');
        setConnectBankOpen(true);
        return;
      }
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const cat =
          prev.categories.find((c) => c.name === input.categoryName) ??
          prev.categories.find((c) => c.type === input.type) ??
          prev.categories[0];
        const acc = prev.accounts.find((a) => a.id === input.accountId) ?? prev.accounts[0];
        if (!acc || !cat) return prev;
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
    [state.accounts.length, formatAmt, showToast],
  );

  const archiveTransaction = useCallback(
    (transactionId: string) => {
      const transaction = state.transactions.find((item) => item.id === transactionId);
      if (!transaction || transaction.archivedAt) return;
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((item) =>
          item.id === transactionId ? { ...item, archivedAt: new Date().toISOString() } : item,
        ),
      }));
      showToast('Transaction moved to Archive', {
        label: 'Undo',
        onUndo: () => {
          setState((prev) => ({
            ...prev,
            transactions: prev.transactions.map((item) => {
              if (item.id !== transactionId) return item;
              const { archivedAt: _archivedAt, ...restored } = item;
              return restored;
            }),
          }));
        },
      });
    },
    [state.transactions, showToast],
  );

  const restoreTransaction = useCallback(
    (transactionId: string) => {
      const transaction = state.transactions.find((item) => item.id === transactionId);
      if (!transaction?.archivedAt) return;
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((item) => {
          if (item.id !== transactionId) return item;
          const { archivedAt: _archivedAt, ...restored } = item;
          return restored;
        }),
      }));
      showToast('Transaction restored to Transactions');
    },
    [state.transactions, showToast],
  );

  const deleteTransactionPermanently = useCallback(
    (transactionId: string) => {
      if (!state.transactions.some((item) => item.id === transactionId)) return;
      setState((prev) => {
        const deletedTransaction = prev.transactions.find((item) => item.id === transactionId);
        const deletedTransactionImportHashes = deletedTransaction?.importHash
          ? [...new Set([...(prev.deletedTransactionImportHashes ?? []), deletedTransaction.importHash])]
          : prev.deletedTransactionImportHashes;
        const nextState = {
          ...prev,
          transactions: prev.transactions.filter((item) => item.id !== transactionId),
          deletedTransactionImportHashes,
        };
        const { insights } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights };
      });
      showToast('Transaction permanently deleted');
    },
    [state.transactions, showToast],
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
      if (state.accounts.length === 0) return 0;
      let importedCount = 0;
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const existingHashes = new Set(
          [
            ...(prev.transactions.map((t) => t.importHash).filter(Boolean) as string[]),
            ...(prev.deletedTransactionImportHashes ?? []),
          ],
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
    [state.accounts.length],
  );

  const importGmailTransactions = useCallback(
    (rows: GmailExpenseImport[]): number => {
      const expected = applyGmailExpenses(state, rows);
      if (expected.importedCount === 0) return 0;
      setState((prev) => {
        const result = applyGmailExpenses(prev, rows);
        if (result.importedCount === 0) return prev;
        const { insights } = computeInsightsAndPlans(result.state);
        return { ...result.state, insights };
      });
      return expected.importedCount;
    },
    [state],
  );

  const splitPaydayDeposit = useCallback(
    (input: {
      label: string;
      currency: CurrencyCode;
      allocations: Array<{ accountId: string; amountUsdCents: number }>;
    }) => {
      const valid = input.allocations.filter((a) => a.amountUsdCents > 0);
      if (valid.length === 0) return;

      const nowIso = new Date().toISOString();
      const stamp = Date.now();
      const createdTxIds = valid.map((_, idx) => `tx-payday-${stamp}-${idx}`);
      const deltaByAcc = new Map<string, number>();
      for (const item of valid) {
        deltaByAcc.set(item.accountId, (deltaByAcc.get(item.accountId) ?? 0) + item.amountUsdCents);
      }

      setState((prev) => {
        const dateStr = `${prev.activeMonth}-${String(prev.dayOfMonth).padStart(2, '0')}`;
        const label = input.label.trim() || 'Payday';
        const nextAccounts = prev.accounts.map((a) => {
          const delta = deltaByAcc.get(a.id);
          if (!delta) return a;
          return { ...a, balanceCents: a.balanceCents + delta, lastSyncedAt: nowIso };
        });
        const newTxs: Transaction[] = valid.map((item, idx) => ({
          id: createdTxIds[idx],
          accountId: item.accountId,
          categoryId: 'cat-salary',
          categoryName: 'Salary',
          type: 'income',
          bucket: 'income',
          amountCents: item.amountUsdCents,
          merchant: label,
          occurredOn: dateStr,
          isRecurring: false,
          source: 'manual',
          status: 'Cleared',
        }));
        const nextState = {
          ...prev,
          accounts: nextAccounts,
          transactions: [...newTxs, ...prev.transactions],
        };
        const { insights, plans } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights, actionPlans: plans };
      });

      const totalCents = valid.reduce((s, a) => s + a.amountUsdCents, 0);
      showToast(
        `Split ${formatMoney(totalCents, input.currency)} across ${valid.length} account${valid.length === 1 ? '' : 's'}`,
        {
          label: 'Undo',
          onUndo: () => {
            const removeSet = new Set(createdTxIds);
            setState((prev) => {
              const nextAccounts = prev.accounts.map((a) => {
                const delta = deltaByAcc.get(a.id);
                if (!delta) return a;
                return { ...a, balanceCents: a.balanceCents - delta, lastSyncedAt: new Date().toISOString() };
              });
              const nextTransactions = prev.transactions.filter((t) => !removeSet.has(t.id));
              const nextState = {
                ...prev,
                accounts: nextAccounts,
                transactions: nextTransactions,
              };
              const { insights, plans } = computeInsightsAndPlans(nextState);
              return { ...nextState, insights, actionPlans: plans };
            });
          },
        },
      );
    },
    [showToast],
  );

  const runQuickLogCommand = useCallback(
    (raw: string) => {
      const action = parseQuickLogInput(raw);
      if (!action) {
        showToast('Include an amount, e.g. "Groceries 45" or "afford 3500 shoes"');
        return;
      }

      const usdBaseAmountCents = convertCurrencyCentsToUsdBaseCents(
        action.amountCents,
        state.profile.currency,
      );

      if (action.kind === 'affordability') {
        const result = evaluateAffordability(snapshot, usdBaseAmountCents, action.label);
        setQuickLogAffordability(result);
        setQuickLogImpactHtml(null);
        return;
      }

      if (state.accounts.length === 0) {
        showToast('Add your first bank or cash wallet before quick logging');
        setConnectBankOpen(true);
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
          transferBetweenAccounts(fromAcc.id, toAcc.id, usdBaseAmountCents);
          const newBal = toAcc.balanceCents + usdBaseAmountCents;
          setQuickLogImpactHtml(
            `Moved <strong>${formatAmt(usdBaseAmountCents)}</strong> from ${fromAcc.institutionName} to ${toAcc.institutionName}. ${toAcc.institutionName} balance is now <strong>${formatAmt(newBal)}</strong>.`,
          );
          showToast(`Transferred ${formatAmt(usdBaseAmountCents)} to ${toAcc.institutionName}`);
        } else {
          showToast('Add a second account to record transfers between accounts');
        }
        return;
      }

      if (action.kind === 'lending') {
        const primary = state.accounts[0];
        if (!primary) return;
        const nowIso = new Date().toISOString();
        setState((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.id === primary.id
              ? { ...a, balanceCents: a.balanceCents - usdBaseAmountCents, lastSyncedAt: nowIso }
              : a,
          ),
          receivables: [
            {
              id: `rec-${Date.now()}`,
              person: action.person,
              note: 'Quick-logged IOU',
              amountCents: usdBaseAmountCents,
              dueLabel: 'Open Receivable',
              collected: false,
            },
            ...prev.receivables,
          ],
        }));
        const nextOwed = snapshot.owedToMeCents + usdBaseAmountCents;
        setQuickLogImpactHtml(
          `Recorded <strong>${formatAmt(usdBaseAmountCents)}</strong> lent to <strong>${action.person}</strong> (debited from ${primary.institutionName}). Total owed to you is now <strong>${formatAmt(nextOwed)}</strong>.`,
        );
        showToast(`Logged ${formatAmt(usdBaseAmountCents)} lent to ${action.person}`);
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
        if (!targetAcc) return;

        addTransaction({
          type: action.type,
          merchant: action.merchant,
          amountCents: usdBaseAmountCents,
          categoryName: action.categoryName,
          accountId: targetAcc.id,
        });

        const bud = snapshot.budgetStatus.find((b) => b.categoryName === action.categoryName);
        if (bud && action.type === 'expense' && bud.limitCents > 0) {
          const newSpent = bud.spentCents + usdBaseAmountCents;
          const pct = Math.round((newSpent / bud.limitCents) * 100);
          setQuickLogImpactHtml(
            `Logged <strong>${formatAmt(usdBaseAmountCents)}</strong> under <strong>${action.categoryName}</strong> (${targetAcc.institutionName}). You are now at <strong>${pct}%</strong> of your ${action.categoryName} cap.`,
          );
        } else {
          const delta = action.type === 'income' ? usdBaseAmountCents : -usdBaseAmountCents;
          setQuickLogImpactHtml(
            `Logged <strong>${formatAmt(usdBaseAmountCents)}</strong> on ${targetAcc.institutionName}. Projected month-end cash is now <strong>${formatAmt(snapshot.endOfMonthProjectedCents + delta)}</strong>.`,
          );
        }
      }
    },
    [
      state.accounts,
      state.bills,
      state.activeMonth,
      state.profile.currency,
      snapshot,
      formatAmt,
      showToast,
      transferBetweenAccounts,
      markBillPaid,
      addTransaction,
    ],
  );

  const addBudget = useCallback(
    (input: { categoryName: string; bucket: 'needs' | 'wants'; limitCents: number }) => {
      const name = input.categoryName.trim();
      if (!name) return;
      const cleanLimit = Math.max(0, input.limitCents);
      const customColors = ['#059669', '#0D9488', '#2563EB', '#D97706', '#7C3AED', '#DB2777'];

      setState((prev) => {
        const lower = name.toLowerCase();
        const existingCat = prev.categories.find(
          (c) => c.type === 'expense' && c.name.trim().toLowerCase() === lower,
        );
        const targetCat = existingCat ?? {
          id: `cat-custom-${Date.now()}`,
          name,
          type: 'expense' as const,
          bucket: input.bucket,
          color: customColors[prev.categories.length % customColors.length],
          isDefault: false,
        };
        const nextCategories = existingCat ? prev.categories : [...prev.categories, targetCat];

        const existingBud = prev.budgets.find(
          (b) =>
            b.month === prev.activeMonth &&
            (b.categoryId === targetCat.id || b.categoryName.trim().toLowerCase() === lower),
        );

        const nextBudgets = existingBud
          ? prev.budgets.map((b) =>
              b.id === existingBud.id
                ? { ...b, categoryId: targetCat.id, categoryName: targetCat.name, bucket: input.bucket, limitCents: cleanLimit }
                : b,
            )
          : [
              ...prev.budgets,
              {
                id: `bud-${Date.now()}`,
                categoryId: targetCat.id,
                categoryName: targetCat.name,
                bucket: input.bucket,
                month: prev.activeMonth,
                limitCents: cleanLimit,
              },
            ];

        const nextState = { ...prev, categories: nextCategories, budgets: nextBudgets };
        const { insights, plans } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights, actionPlans: plans };
      });
      showToast(`Added budget for "${name}"`);
    },
    [showToast],
  );

  const removeBudget = useCallback(
    (budgetId: string) => {
      const removed = state.budgets.find((b) => b.id === budgetId) ?? null;
      setState((prev) => {
        const nextBudgets = prev.budgets.filter((b) => b.id !== budgetId);
        const nextState = { ...prev, budgets: nextBudgets };
        const { insights, plans } = computeInsightsAndPlans(nextState);
        return { ...nextState, insights, actionPlans: plans };
      });
      showToast(
        'Budget removed',
        removed
          ? {
              label: 'Undo',
              onUndo: () => {
                setState((prev) => {
                  if (prev.budgets.some((b) => b.id === removed.id)) return prev;
                  const nextState = { ...prev, budgets: [removed, ...prev.budgets] };
                  const { insights, plans } = computeInsightsAndPlans(nextState);
                  return { ...nextState, insights, actionPlans: plans };
                });
              },
            }
          : undefined,
      );
    },
    [state.budgets, showToast],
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
    showToast('Copied budget limits from previous month if available');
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
      if (state.accounts.length === 0) {
        showToast('Connect a bank or wallet account first');
        setConnectBankOpen(true);
        return;
      }
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const inst = prev.installments.find((i) => i.id === installmentId);
        if (!inst) return prev;
        const acc = prev.accounts.find((a) => a.id === inst.accountId) ?? prev.accounts[0];
        if (!acc) return prev;
        const nextPaidMonths = Math.min(inst.totalMonths, inst.paidMonths + 1);
        const newTx: Transaction = {
          id: `inst-${Date.now()}`,
          accountId: acc.id,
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
            a.id === acc.id
              ? { ...a, balanceCents: a.balanceCents - inst.monthlyCents, lastSyncedAt: nowIso }
              : a,
          ),
          transactions: [newTx, ...prev.transactions],
        };
      });
      showToast(`Settled installment for ${target.name}`);
    },
    [state.installments, state.activeMonth, state.accounts.length, showToast],
  );

  const collectReceivable = useCallback(
    (receivableId: string) => {
      const target = state.receivables.find((r) => r.id === receivableId);
      if (!target || target.collected) return;
      if (state.accounts.length === 0) {
        showToast('Connect a bank or wallet account first');
        setConnectBankOpen(true);
        return;
      }
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const rec = prev.receivables.find((r) => r.id === receivableId);
        if (!rec || rec.collected) return prev;
        const primary = prev.accounts[0];
        if (!primary) return prev;
        const newTx: Transaction = {
          id: `col-${Date.now()}`,
          accountId: primary.id,
          categoryId: 'cat-salary',
          categoryName: 'Salary',
          type: 'income',
          bucket: 'income',
          amountCents: rec.amountCents,
          merchant: `Collection: ${rec.person}`,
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
    [state.receivables, state.accounts.length, formatAmt, showToast],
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

  const removeDebt = useCallback(
    (debtId: string) => {
      const target = state.debts.find((d) => d.id === debtId);
      setState((prev) => ({
        ...prev,
        debts: prev.debts.filter((d) => d.id !== debtId),
      }));
      if (target) {
        showToast(`Removed debt "${target.name}"`);
      }
    },
    [state.debts, showToast],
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

      const action = parseCoachAction(trimmed, state.profile.currency);
      if (action) {
        const fmtLocal = (cents: number) => formatMoney(cents, state.profile.currency);
        const nowIso = new Date().toISOString();
        const todayStr = `${state.activeMonth}-${String(state.dayOfMonth).padStart(2, '0')}`;
        const makeAssistantMsg = (
          content: string,
          citations: CoachMessage['citations'] = [],
        ): CoachMessage => ({
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          content,
          citations,
          modelUsed: 'Verdant Account Assistant',
          createdAt: nowIso,
        });

        const buildAccountFromCatalog = (bankKey: BankKey, initialCents: number): VirtualAccount => {
          const tpl = BANK_CATALOG.find((b) => b.key === bankKey) ?? BANK_CATALOG[0];
          return {
            id: `acc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            bankKey: tpl.key,
            institutionName: tpl.label,
            accountName: tpl.defaultName,
            accountType: tpl.defaultType,
            last4: tpl.last4,
            expiry: '12/29',
            network: tpl.network,
            balanceCents: initialCents,
            lastSyncedAt: nowIso,
          };
        };

        if (action.kind === 'set_theme') {
          setThemeState(action.theme);
          showToast(`Switched to ${action.theme} mode`);
          setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              makeAssistantMsg(`Done. Switched Verdant to **${action.theme} mode**.`),
            ],
          }));
          return;
        }

        if (action.kind === 'set_currency') {
          setCurrency(action.currency);
          setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              makeAssistantMsg(`Done. Display currency is now **${action.currency}**.`),
            ],
          }));
          return;
        }

        if (action.kind === 'set_monthly_income') {
          updateProfile({ monthlyIncomeCents: action.amountUsdCents });
          setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Updated your monthly income baseline to **${fmtLocal(action.amountUsdCents)}**.`,
                [{ label: 'Monthly Income', cents: action.amountUsdCents }],
              ),
            ],
          }));
          return;
        }

        if (action.kind === 'deposit_account') {
          const existing = state.accounts.find((a) => a.bankKey === action.bankKey);
          const tpl = BANK_CATALOG.find((b) => b.key === action.bankKey);
          const label = existing?.institutionName ?? tpl?.label ?? action.bankKey.toUpperCase();
          const newBal = (existing?.balanceCents ?? 0) + action.amountUsdCents;
          const targetAcc = existing ?? buildAccountFromCatalog(action.bankKey, action.amountUsdCents);

          const depositTx: Transaction = {
            id: `tx-${Date.now()}`,
            accountId: targetAcc.id,
            categoryId: 'cat-salary',
            categoryName: 'Deposit',
            type: 'income',
            bucket: 'income',
            amountCents: action.amountUsdCents,
            merchant: `${label} Deposit`,
            occurredOn: todayStr,
            isRecurring: false,
            source: 'quick_log',
            status: 'Cleared',
            note: action.note,
          };

          setState((prev) => {
            const nextAccounts = existing
              ? prev.accounts.map((a) =>
                  a.id === existing.id
                    ? { ...a, balanceCents: a.balanceCents + action.amountUsdCents, lastSyncedAt: nowIso }
                    : a,
                )
              : [targetAcc, ...prev.accounts];
            return {
              ...prev,
              accounts: nextAccounts,
              transactions: [depositTx, ...prev.transactions],
              messages: [
                ...prev.messages,
                makeAssistantMsg(
                  existing
                    ? `Done. Added **${formatMoney(action.amountUsdCents, action.currency)}** to **${label}**. New balance: **${fmtLocal(newBal)}**.`
                    : `Done. Created **${label}** and added **${formatMoney(action.amountUsdCents, action.currency)}**.`,
                  [
                    { label: 'Amount Added', cents: action.amountUsdCents },
                    { label: `${label} New Balance`, cents: newBal },
                  ],
                ),
              ],
            };
          });
          if (!existing) setSelectedAccountId(targetAcc.id);
          showToast(`Added ${formatMoney(action.amountUsdCents, action.currency)} to ${label}`);
          return;
        }

        if (action.kind === 'set_balance') {
          const existing = state.accounts.find((a) => a.bankKey === action.bankKey);
          const tpl = BANK_CATALOG.find((b) => b.key === action.bankKey);
          const label = existing?.institutionName ?? tpl?.label ?? action.bankKey.toUpperCase();
          const targetAcc = existing ?? buildAccountFromCatalog(action.bankKey, action.amountUsdCents);

          setState((prev) => ({
            ...prev,
            accounts: existing
              ? prev.accounts.map((a) =>
                  a.id === existing.id
                    ? { ...a, balanceCents: action.amountUsdCents, lastSyncedAt: nowIso }
                    : a,
                )
              : [targetAcc, ...prev.accounts],
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Set **${label}** balance to **${formatMoney(action.amountUsdCents, action.currency)}**.`,
                [{ label: `${label} Balance`, cents: action.amountUsdCents }],
              ),
            ],
          }));
          if (!existing) setSelectedAccountId(targetAcc.id);
          showToast(`Updated ${label} balance`);
          return;
        }

        if (action.kind === 'create_account') {
          const tpl = BANK_CATALOG.find((b) => b.key === action.bankKey);
          const label = tpl?.label ?? action.bankKey.toUpperCase();
          const acc = buildAccountFromCatalog(action.bankKey, action.amountUsdCents);
          setState((prev) => ({
            ...prev,
            accounts: [acc, ...prev.accounts],
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Added **${acc.accountName}** (${label}) with starting balance **${fmtLocal(action.amountUsdCents)}**.`,
                [{ label: `${label} Balance`, cents: action.amountUsdCents }],
              ),
            ],
          }));
          setSelectedAccountId(acc.id);
          showToast(`Connected ${label}`);
          return;
        }

        if (action.kind === 'remove_account') {
          const target = state.accounts.find((a) => a.bankKey === action.bankKey);
          if (!target) {
            setState((prev) => ({
              ...prev,
              messages: [
                ...prev.messages,
                makeAssistantMsg(`I could not find a **${action.bankKey.toUpperCase()}** account to remove.`),
              ],
            }));
            return;
          }
          removeVirtualAccount(target.id);
          setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              makeAssistantMsg(`Done. Removed **${target.accountName}** (${target.institutionName}).`),
            ],
          }));
          return;
        }

        if (action.kind === 'log_expense') {
          const targetAcc =
            (action.bankKey ? state.accounts.find((a) => a.bankKey === action.bankKey) : undefined) ??
            state.accounts[0];
          if (!targetAcc) {
            setState((prev) => ({
              ...prev,
              messages: [
                ...prev.messages,
                makeAssistantMsg(
                  'You have no bank or e-wallet account yet. Say *"Add 1,500 pesos on my GCash"* first.',
                ),
              ],
            }));
            return;
          }
          const isCredit = targetAcc.accountType === 'credit';
          const nextBal = isCredit
            ? targetAcc.balanceCents + action.amountUsdCents
            : Math.max(0, targetAcc.balanceCents - action.amountUsdCents);
          const expTx: Transaction = {
            id: `tx-${Date.now()}`,
            accountId: targetAcc.id,
            categoryId: 'cat-shopping',
            categoryName: action.categoryName,
            type: 'expense',
            bucket: action.bucket,
            amountCents: action.amountUsdCents,
            merchant: action.merchant,
            occurredOn: todayStr,
            isRecurring: false,
            source: 'quick_log',
            status: 'Cleared',
          };
          setState((prev) => ({
            ...prev,
            accounts: prev.accounts.map((a) =>
              a.id === targetAcc.id ? { ...a, balanceCents: nextBal, lastSyncedAt: nowIso } : a,
            ),
            transactions: [expTx, ...prev.transactions],
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Deducted **${formatMoney(action.amountUsdCents, action.currency)}** for **${action.merchant}** from **${targetAcc.institutionName}**. New balance: **${fmtLocal(nextBal)}**.`,
                [
                  { label: 'Amount Deducted', cents: -action.amountUsdCents },
                  { label: `${targetAcc.institutionName} Balance`, cents: nextBal },
                ],
              ),
            ],
          }));
          showToast(`Logged ${action.merchant} on ${targetAcc.institutionName}`);
          return;
        }

        if (action.kind === 'transfer_accounts') {
          const fromAcc = state.accounts.find((a) => a.bankKey === action.fromBankKey);
          const toAcc = state.accounts.find((a) => a.bankKey === action.toBankKey);
          if (!fromAcc || !toAcc) {
            setState((prev) => ({
              ...prev,
              messages: [
                ...prev.messages,
                makeAssistantMsg(
                  `Please make sure both **${action.fromBankKey.toUpperCase()}** and **${action.toBankKey.toUpperCase()}** accounts exist before transferring.`,
                ),
              ],
            }));
            return;
          }
          transferBetweenAccounts(fromAcc.id, toAcc.id, action.amountUsdCents);
          setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Transferred **${formatMoney(action.amountUsdCents, action.currency)}** from **${fromAcc.institutionName}** to **${toAcc.institutionName}**.`,
                [{ label: 'Transferred', cents: action.amountUsdCents }],
              ),
            ],
          }));
          return;
        }

        if (action.kind === 'set_budget') {
          addBudget({
            categoryName: action.categoryName,
            bucket: action.bucket,
            limitCents: action.limitUsdCents,
          });
          setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Set a **${formatMoney(action.limitUsdCents, action.currency)}** monthly budget for **${action.categoryName}** (${action.bucket}).`,
                [{ label: `${action.categoryName} Budget`, cents: action.limitUsdCents }],
              ),
            ],
          }));
          return;
        }

        if (action.kind === 'schedule_bill') {
          const acc =
            (action.bankKey ? state.accounts.find((a) => a.bankKey === action.bankKey) : undefined) ??
            state.accounts[0];
          if (!acc) {
            setState((prev) => ({
              ...prev,
              messages: [
                ...prev.messages,
                makeAssistantMsg(
                  'Connect an account first before scheduling a bill (for example: *"Add 5,000 pesos on my BPI"*).',
                ),
              ],
            }));
            return;
          }
          addMonthlyBill({
            name: action.name,
            categoryName: 'Utilities & Bills',
            amountCents: action.amountUsdCents,
            dueDay: action.dueDay,
            accountId: acc.id,
            remindDaysBefore: 3,
          });
          setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Scheduled **${action.name}** (**${formatMoney(action.amountUsdCents, action.currency)}**) due every day **${action.dueDay}** on **${acc.institutionName}**.`,
                [{ label: action.name, cents: action.amountUsdCents }],
              ),
            ],
          }));
          return;
        }

        if (action.kind === 'add_debt') {
          addDebt({
            name: action.name,
            debtType: action.debtType,
            balanceCents: action.balanceUsdCents,
            aprBps: action.aprBps,
            minPaymentCents: action.minPaymentUsdCents,
            dueDay: 15,
          });
          setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Added **${action.name}** (${formatMoney(action.balanceUsdCents, action.currency)} at **${(action.aprBps / 100).toFixed(2)}% APR**) to Goals & Debt.`,
                [{ label: action.name, cents: action.balanceUsdCents }],
              ),
            ],
          }));
          return;
        }

        if (action.kind === 'add_receivable') {
          const rec = {
            id: `rec-${Date.now()}`,
            person: action.person,
            note: action.note,
            amountCents: action.amountUsdCents,
            dueLabel: 'Open Receivable',
            collected: false,
          };
          setState((prev) => ({
            ...prev,
            receivables: [rec, ...prev.receivables],
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Recorded that **${action.person}** owes you **${formatMoney(action.amountUsdCents, action.currency)}**.`,
                [{ label: `Owed by ${action.person}`, cents: action.amountUsdCents }],
              ),
            ],
          }));
          showToast(`Recorded IOU for ${action.person}`);
          return;
        }

        if (action.kind === 'collect_receivable') {
          const match = state.receivables.find(
            (r) => !r.collected && r.person.toLowerCase().includes(action.personHint.toLowerCase()),
          );
          if (!match) {
            setState((prev) => ({
              ...prev,
              messages: [
                ...prev.messages,
                makeAssistantMsg(`No pending IOU found matching **${action.personHint}**.`),
              ],
            }));
            return;
          }
          collectReceivable(match.id);
          setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              makeAssistantMsg(
                `Done. Marked **${match.person}** (${fmtLocal(match.amountCents)}) as collected and deposited it to your primary account.`,
                [{ label: 'Collected', cents: match.amountCents }],
              ),
            ],
          }));
          return;
        }
      }

      setIsCoachThinking(true);
      try {
        const reply = await requestCoachResponse({
          prompt: trimmed,
          snapshot,
          state,
          conversationId,
          cloudEnabled: authUser?.provider === 'neon',
        });
        if (reply.conversationId) {
          setConversationId(reply.conversationId);
        }
        if (reply.quota) {
          setCoachQuota(reply.quota);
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
    [
      snapshot,
      state,
      conversationId,
      authUser,
      setCurrency,
      updateProfile,
      removeVirtualAccount,
      transferBetweenAccounts,
      addBudget,
      addMonthlyBill,
      addDebt,
      collectReceivable,
      showToast,
    ],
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
        const existingIds = new Set(
          prev.budgets.filter((b) => b.month === prev.activeMonth).map((b) => b.categoryId),
        );
        const updatedBudgets = prev.budgets.map((b) =>
          b.month === prev.activeMonth && proposedMap.has(b.categoryId)
            ? { ...b, limitCents: proposedMap.get(b.categoryId)! }
            : b,
        );
        const addedBudgets = plan.proposedBudgets
          .filter((pb) => !existingIds.has(pb.categoryId))
          .map((pb, idx) => {
            const cat = prev.categories.find((c) => c.id === pb.categoryId);
            return {
              id: `bud-ai-${Date.now()}-${idx}`,
              categoryId: pb.categoryId,
              categoryName: pb.categoryName,
              bucket: (cat?.bucket === 'wants' ? 'wants' : 'needs') as 'needs' | 'wants',
              month: prev.activeMonth,
              limitCents: pb.limitCents,
            };
          });
        return {
          ...prev,
          budgets: [...updatedBudgets, ...addedBudgets],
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

  const value: FinanceContextValue = {
    state,
    snapshot,
    recurringCharges,
    activeTab,
    setActiveTab,
    theme,
    setTheme,
    toggleTheme,
    hideBalances,
    toggleHideBalances,
    carouselIndex,
    selectedAccountId,
    rotateCarousel,
    selectBankCard,
    formatAmt,
    authLoading,
    authUser,
    legacyImportEmail: pendingLegacyImport?.user.email ?? null,
    legacyImportSnapshots: pendingLegacyImport?.snapshots ?? null,
    chooseLegacyImportSnapshot,
    cancelLegacyImport: signOut,
    mode: authUser?.provider === 'neon' ? 'neon' : 'local',
    userEmail: authUser?.email ?? null,
    signIn,
    signUp,
    resetPassword,
    signOut,
    deleteAccount,
    legalModalTab,
    legalConsentAccepted,
    setLegalConsentAccepted,
    openLegalModal,
    closeLegalModal,
    guideOpen,
    startGuide,
    closeGuide,
    coachDrawerOpen,
    openCoachDrawer,
    closeCoachDrawer,
    alertsDrawerOpen,
    setAlertsDrawerOpen,
    connectBankOpen,
    setConnectBankOpen,
    editingAccountId,
    setEditingAccountId,
    scheduleBillOpen,
    setScheduleBillOpen,
    addTxOpen,
    setAddTxOpen,
    csvImportOpen,
    setCsvImportOpen,
    paydaySplitOpen,
    setPaydaySplitOpen,
    txFilterAccountId,
    setTxFilterAccountId,
    quickLogImpactHtml,
    dismissQuickLogImpact: () => setQuickLogImpactHtml(null),
    quickLogAffordability,
    dismissQuickLogAffordability: () => setQuickLogAffordability(null),
    runQuickLogCommand,
    toastMessage,
    toastUndo,
    dismissToast,
    showToast,
    setCurrency,
    updateProfile,
    setActiveMonth,
    reconcileAccounts,
    addVirtualAccount,
    updateVirtualAccount,
    removeVirtualAccount,
    splitPaydayDeposit,
    transferBetweenAccounts,
    addMonthlyBill,
    markBillPaid,
    dismissAlert,
    addTransaction,
    archiveTransaction,
    restoreTransaction,
    deleteTransactionPermanently,
    importCsvTransactions,
    importGmailTransactions,
    addBudget,
    removeBudget,
    updateBudgetLimit,
    copyPreviousMonthBudgets,
    contributeGoal,
    payInstallment,
    collectReceivable,
    addDebt,
    removeDebt,
    isCoachThinking,
    coachQuota: authUser ? coachQuota : null,
    updateCoachQuota: setCoachQuota,
    sendCoachMessage,
    refreshInsights,
    updateInsightStatus,
    generatePlan,
    applyBudgetPlan,
    togglePlanStep,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
