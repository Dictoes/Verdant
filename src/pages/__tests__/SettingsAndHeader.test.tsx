import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { HeaderNav } from '../../components/Layout/HeaderNav';
import { SidebarNav } from '../../components/Layout/SidebarNav';
import { FinanceProvider } from '../../context/FinanceContext';
import { signUpUser } from '../../services/authService';
import { loadUserState, saveUserState } from '../../services/financeService';
import { SettingsPage } from '../SettingsPage';

describe('Header, Sidebar, and Settings deduplication', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps unique global controls in Header and removes duplicates from Sidebar and Settings', async () => {
    const { user } = await signUpUser({
      email: 'clean@example.com',
      password: 'Password123',
      displayName: 'Clean Tester',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, {
      displayName: 'Clean Tester',
      email: user!.email,
    });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, onboardingCompleted: true },
      accounts: [
        {
          id: 'acc-gcash-test',
          bankKey: 'gcash',
          institutionName: 'GCash',
          accountName: 'GCash Wallet',
          accountType: 'ewallet',
          last4: '7720',
          expiry: '12/29',
          network: 'visa',
          balanceCents: 100000,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    });

    render(
      <FinanceProvider>
        <HeaderNav onOpenMobileNav={() => undefined} />
        <SidebarNav mobileOpen={false} onClose={() => undefined} />
        <SettingsPage />
      </FinanceProvider>,
    );

    await waitFor(() => {
      expect(document.getElementById('settings-save-btn')).toBeTruthy();
    });

    // Header owns the 4 unique global controls including visible "Guide"
    expect(document.getElementById('currency-selector')).toBeTruthy();
    const guideBtn = document.getElementById('header-guide-btn');
    expect(guideBtn).toBeTruthy();
    expect(guideBtn?.textContent).toContain('Guide');
    expect(document.getElementById('header-privacy-btn')).toBeTruthy();
    expect(document.getElementById('theme-toggle-btn')).toBeTruthy();
    expect(document.getElementById('header-alerts-btn')).toBeTruthy();
    expect(document.getElementById('header-ask-coach-btn')).toBeNull();

    // Hide balances privacy toggle masks and unmasks total cash in Sidebar
    const privacyBtn = document.getElementById('header-privacy-btn')!;
    expect(screen.getByText(/\$1,000\.00/)).toBeTruthy();
    fireEvent.click(privacyBtn);
    await waitFor(() => {
      expect(screen.getByText('••••••')).toBeTruthy();
    });
    fireEvent.click(privacyBtn);
    await waitFor(() => {
      expect(screen.getByText(/\$1,000\.00/)).toBeTruthy();
    });

    // Sidebar has no duplicate Sign Out button
    expect(document.getElementById('sidebar-signout-btn')).toBeNull();
    expect(document.getElementById('nav-tab-archive')?.textContent).toContain('Archive');

    // Settings owns Profile, Sign Out, Data Exports, Delete Account, and 4 Legal policies
    expect(document.getElementById('settings-display-name')).toBeTruthy();
    expect(document.getElementById('settings-income')).toBeTruthy();
    expect(document.getElementById('settings-tone')).toBeTruthy();
    expect(document.getElementById('settings-signout-btn')).toBeTruthy();
    expect(screen.getByText('Export Ledger (CSV)')).toBeTruthy();
    expect(screen.getByText('Export Monthly Summary')).toBeTruthy();
    expect(screen.getByText('Export Backup (JSON)')).toBeTruthy();
    expect(document.getElementById('delete-account-open-btn')).toBeTruthy();
    expect(screen.getByText('Privacy Policy')).toBeTruthy();
    expect(screen.getByText('Terms & Conditions')).toBeTruthy();
    expect(screen.getByText('Data Security Policy')).toBeTruthy();
    expect(screen.getByText('Terms of Use')).toBeTruthy();

    // No duplicate Theme, Currency, or Replay Guide controls in Settings
    expect(document.getElementById('settings-theme-light')).toBeNull();
    expect(document.getElementById('settings-theme-dark')).toBeNull();
    expect(document.getElementById('settings-currency')).toBeNull();
    expect(document.getElementById('settings-replay-guide-btn')).toBeNull();

    // Theme toggle switches cleanly between light and dark
    const themeBtn = document.getElementById('theme-toggle-btn')!;
    expect(document.documentElement.dataset.theme).toBe('light');
    fireEvent.click(themeBtn);
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('dark');
    });
    fireEvent.click(themeBtn);
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('light');
    });

    // Auto-Detect Notifications was removed
    expect(document.getElementById('auto-detect-toggle-btn')).toBeNull();
  });
});
