import { Suspense, lazy, useEffect, useState } from 'react';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { AuthScreen } from './components/Auth/AuthScreen';
import { LegacySnapshotPicker } from './components/Auth/LegacySnapshotPicker';
import { AiOnboardingGuide } from './components/Guide/AiOnboardingGuide';
import { GmailAutoSync } from './components/Settings/GmailAutoSync';
import { AlertsDrawer } from './components/Layout/AlertsDrawer';
import { CoachDrawer } from './components/Layout/CoachDrawer';
import { ErrorBoundary } from './components/Layout/ErrorBoundary';
import { HeaderNav } from './components/Layout/HeaderNav';
import { MobileBottomNav } from './components/Layout/MobileBottomNav';
import { QuickLogBar } from './components/Layout/QuickLogBar';
import { SidebarNav } from './components/Layout/SidebarNav';
import { WorkspaceSkeleton } from './components/Layout/WorkspaceSkeleton';
import { AddTransactionModal } from './components/Modals/AddTransactionModal';
import { ConnectBankModal } from './components/Modals/ConnectBankModal';
import { CsvImportModal } from './components/Modals/CsvImportModal';
import { EditBankModal } from './components/Modals/EditBankModal';
import { LegalModal } from './components/Modals/LegalModal';
import { PaydaySplitModal } from './components/Modals/PaydaySplitModal';
import { ScheduleBillModal } from './components/Modals/ScheduleBillModal';
import { HomePage } from './pages/HomePage';

const AccountsForecastPage = lazy(() =>
  import('./pages/AccountsForecastPage').then((m) => ({ default: m.AccountsForecastPage })),
);
const ArchivePage = lazy(() =>
  import('./pages/ArchivePage').then((m) => ({ default: m.ArchivePage })),
);
const BudgetsPage = lazy(() =>
  import('./pages/BudgetsPage').then((m) => ({ default: m.BudgetsPage })),
);
const CoachPage = lazy(() =>
  import('./pages/CoachPage').then((m) => ({ default: m.CoachPage })),
);
const GoalsDebtPage = lazy(() =>
  import('./pages/GoalsDebtPage').then((m) => ({ default: m.GoalsDebtPage })),
);
const LedgerPage = lazy(() =>
  import('./pages/LedgerPage').then((m) => ({ default: m.LedgerPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

function RouteSkeleton() {
  return (
    <div
      className="surface-card"
      style={{ minHeight: 240, display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
      aria-busy="true"
    >
      <span className="sk-bone" style={{ width: '38%', height: 22 }} />
      <span className="sk-bone" style={{ width: '100%', height: 96 }} />
      <span className="sk-bone" style={{ width: '74%', height: 18 }} />
    </div>
  );
}

function VerdantShell() {
  const {
    activeTab,
    setActiveTab,
    toastMessage,
    toastUndo,
    dismissToast,
    authLoading,
    authUser,
    legacyImportEmail,
    legacyImportSnapshots,
    chooseLegacyImportSnapshot,
    cancelLegacyImport,
    theme,
    toggleTheme,
    signIn,
    signUp,
    resetPassword,
    legalModalTab,
    openLegalModal,
    closeLegalModal,
    showToast,
    legalConsentAccepted,
    setLegalConsentAccepted,
  } = useFinance();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gmailStatus = params.get('gmail');
    if (gmailStatus !== 'connected' && gmailStatus !== 'error') return;

    setActiveTab('settings');
    showToast(
      gmailStatus === 'connected'
        ? 'Google account connected. Gmail sync is ready in Settings.'
        : params.get('message') ?? 'Google account connection was not completed.',
    );
    params.delete('gmail');
    params.delete('message');
    const remainingQuery = params.toString();
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${remainingQuery ? `?${remainingQuery}` : ''}${window.location.hash}`,
    );
  }, [setActiveTab, showToast]);

  if (authLoading) {
    return <WorkspaceSkeleton />;
  }

  if (legacyImportSnapshots && legacyImportEmail) {
    return (
      <LegacySnapshotPicker
        email={legacyImportEmail}
        snapshots={legacyImportSnapshots}
        onImport={chooseLegacyImportSnapshot}
        onCancel={cancelLegacyImport}
      />
    );
  }

  if (!authUser) {
    return (
      <>
        <AuthScreen
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenLegal={openLegalModal}
          legalConsentAccepted={legalConsentAccepted}
          onLegalConsentChange={setLegalConsentAccepted}
          onSignIn={signIn}
          onSignUp={signUp}
          onResetPassword={resetPassword}
        />
        <LegalModal
          activeTab={legalModalTab}
          onSelectTab={openLegalModal}
          onClose={closeLegalModal}
          onAcceptAll={() => setLegalConsentAccepted(true)}
        />
        {toastMessage && (
          <div role="status" className="toast-banner fade-in">
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="app-shell">
      <SidebarNav
        mobileOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
      />

      <div className="app-main-column">
        <HeaderNav onOpenMobileNav={() => setMobileNavOpen(true)} />
        <QuickLogBar />

        <main className="main-content">
          <Suspense fallback={<RouteSkeleton />}>
            {activeTab === 'home' && <HomePage />}
            {activeTab === 'accounts' && <AccountsForecastPage />}
            {activeTab === 'ledger' && <LedgerPage />}
            {activeTab === 'archive' && <ArchivePage />}
            {activeTab === 'budgets' && <BudgetsPage />}
            {activeTab === 'goals' && <GoalsDebtPage />}
            {activeTab === 'coach' && <CoachPage />}
            {activeTab === 'settings' && <SettingsPage />}
          </Suspense>
        </main>
      </div>

      <AlertsDrawer />
      <CoachDrawer />
      <MobileBottomNav />
      <ConnectBankModal />
      <EditBankModal />
      <PaydaySplitModal />
      <ScheduleBillModal />
      <AddTransactionModal />
      <CsvImportModal />
      <AiOnboardingGuide />
      <LegalModal
        activeTab={legalModalTab}
        onSelectTab={openLegalModal}
        onClose={closeLegalModal}
      />

      {toastMessage && (
        <div role="status" className="toast-banner fade-in">
          <span>{toastMessage}</span>
          {toastUndo && (
            <button
              type="button"
              className="toast-undo-btn"
              onClick={() => {
                toastUndo.onUndo();
                dismissToast();
              }}
            >
              {toastUndo.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceProvider>
        <GmailAutoSync />
        <VerdantShell />
      </FinanceProvider>
    </ErrorBoundary>
  );
}
