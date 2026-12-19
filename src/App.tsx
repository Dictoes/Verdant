import { useState } from 'react';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { AlertsDrawer } from './components/Layout/AlertsDrawer';
import { AuthModal } from './components/Layout/AuthModal';
import { CoachDrawer } from './components/Layout/CoachDrawer';
import { HeaderNav } from './components/Layout/HeaderNav';
import { QuickLogBar } from './components/Layout/QuickLogBar';
import { SidebarNav } from './components/Layout/SidebarNav';
import { AddTransactionModal } from './components/Modals/AddTransactionModal';
import { ConnectBankModal } from './components/Modals/ConnectBankModal';
import { CsvImportModal } from './components/Modals/CsvImportModal';
import { ScheduleBillModal } from './components/Modals/ScheduleBillModal';
import { AccountsForecastPage } from './pages/AccountsForecastPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { CoachPage } from './pages/CoachPage';
import { GoalsDebtPage } from './pages/GoalsDebtPage';
import { HomePage } from './pages/HomePage';
import { LedgerPage } from './pages/LedgerPage';
import { SettingsPage } from './pages/SettingsPage';

function VerdantShell() {
  const { activeTab, toastMessage } = useFinance();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
          {activeTab === 'home' && <HomePage />}
          {activeTab === 'accounts' && <AccountsForecastPage />}
          {activeTab === 'ledger' && <LedgerPage />}
          {activeTab === 'budgets' && <BudgetsPage />}
          {activeTab === 'goals' && <GoalsDebtPage />}
          {activeTab === 'coach' && <CoachPage />}
          {activeTab === 'settings' && <SettingsPage />}
        </main>
      </div>

      <AlertsDrawer />
      <CoachDrawer />
      <AuthModal />
      <ConnectBankModal />
      <ScheduleBillModal />
      <AddTransactionModal />
      <CsvImportModal />

      {toastMessage && (
        <div role="status" className="toast-banner fade-in">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <FinanceProvider>
      <VerdantShell />
    </FinanceProvider>
  );
}
