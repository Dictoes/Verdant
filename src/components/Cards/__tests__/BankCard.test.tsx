import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FinanceProvider, useFinance } from '../../../context/FinanceContext';
import { signUpUser } from '../../../services/authService';
import { loadUserState, saveUserState } from '../../../services/financeService';
import { EditBankModal } from '../../Modals/EditBankModal';
import { BankCard } from '../BankCard';

function TestBankCardsHost() {
  const { state, snapshot, setCurrency } = useFinance();
  return (
    <div>
      <button type="button" onClick={() => setCurrency('USD')}>
        Switch USD
      </button>
      <button type="button" onClick={() => setCurrency('AED')}>
        Switch AED
      </button>
      <output data-testid="safe-to-spend">{snapshot.safeToSpendCents}</output>
      <output data-testid="net-flow">{snapshot.netCashFlowCents}</output>
      {state.accounts.map((acc) => (
        <BankCard key={acc.id} account={acc} />
      ))}
      <EditBankModal />
    </div>
  );
}

function SingleSlotCarouselHost() {
  const { state } = useFinance();
  const activeAcc = state.accounts[0];
  if (!activeAcc) return <div>No accounts</div>;
  return <BankCard account={activeAcc} />;
}

describe('BankCard edit and remove actions', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('does not leak delete confirmation state to the next account after deleting the first', async () => {
    const { user } = await signUpUser({
      email: 'carousel@example.com',
      password: 'Password123',
      displayName: 'Carousel Tester',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, {
      displayName: 'Carousel Tester',
      email: user!.email,
    });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, onboardingCompleted: true },
      accounts: [
        {
          id: 'acc-bpi',
          bankKey: 'bpi',
          institutionName: 'BPI',
          accountName: 'BPI Main Checking',
          accountType: 'checking',
          last4: '4821',
          expiry: '12/29',
          network: 'mastercard',
          balanceCents: 125000,
          lastSyncedAt: new Date().toISOString(),
        },
        {
          id: 'acc-gotyme',
          bankKey: 'gotyme',
          institutionName: 'GoTyme',
          accountName: 'GoTyme Go Save',
          accountType: 'savings',
          last4: '8824',
          expiry: '12/29',
          network: 'visa',
          balanceCents: 200000,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    });

    render(
      <FinanceProvider>
        <SingleSlotCarouselHost />
      </FinanceProvider>,
    );

    const removeBtn = await waitFor(() =>
      screen.getByRole('button', { name: /Remove BPI Main Checking/i }),
    );
    fireEvent.click(removeBtn);
    expect(screen.getByText('Are you sure you want to remove this account?')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));

    expect(await screen.findByText('GoTyme Go Save')).toBeTruthy();
    expect(screen.queryByText('Are you sure you want to remove this account?')).toBeNull();
  });

  it('edits nickname and balance via EditBankModal and removes card after inline confirmation', async () => {
    const { user } = await signUpUser({
      email: 'cards@example.com',
      password: 'Password123',
      displayName: 'Card Tester',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, { displayName: 'Card Tester', email: user!.email });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, onboardingCompleted: true },
      accounts: [
        {
          id: 'acc-gotyme',
          bankKey: 'gotyme',
          institutionName: 'GoTyme',
          accountName: 'GoTyme Go Save',
          accountType: 'savings',
          last4: '8824',
          expiry: '12/29',
          network: 'visa',
          balanceCents: 100000,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    });

    render(
      <FinanceProvider>
        <TestBankCardsHost />
      </FinanceProvider>,
    );

    const editBtn = await waitFor(() =>
      screen.getByRole('button', { name: /Edit GoTyme Go Save/i }),
    );
    expect(screen.getByTestId('safe-to-spend').textContent).toBe('100000');

    // Edit card nickname & balance
    fireEvent.click(editBtn);
    const nameInput = (await screen.findByLabelText(/Account Nickname/i)) as HTMLInputElement;
    const balanceInput = screen.getByLabelText(/Balance \(USD/i) as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Emergency GoTyme' } });
    fireEvent.change(balanceInput, { target: { value: '2500' } });
    fireEvent.click(document.getElementById('edit-bank-submit')!);

    expect(await screen.findByText('Emergency GoTyme')).toBeTruthy();
    expect(screen.getByText('$2,500.00')).toBeTruthy();
    expect(screen.getByTestId('safe-to-spend').textContent).toBe('250000');
    expect(screen.getByTestId('net-flow').textContent).toBe('150000');

    // Inline eye button directly on BankCard hides & reveals cash balance
    const cardEyeBtn = screen.getByRole('button', { name: /Hide cash balance/i });
    fireEvent.click(cardEyeBtn);
    expect(screen.getByText('••••••')).toBeTruthy();
    expect(screen.queryByText('$2,500.00')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Show cash balance/i }));
    expect(screen.getByText('$2,500.00')).toBeTruthy();

    // Remove card inline confirmation -> No keeps card
    fireEvent.click(screen.getByRole('button', { name: /Remove Emergency GoTyme/i }));
    expect(screen.getByText('Are you sure you want to remove this account?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(screen.getByText('Emergency GoTyme')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Edit Emergency GoTyme/i }));
    fireEvent.change(screen.getByLabelText(/Balance \(USD/i), { target: { value: '1200' } });
    fireEvent.click(document.getElementById('edit-bank-submit')!);
    expect(screen.getByTestId('safe-to-spend').textContent).toBe('120000');
    expect(screen.getByTestId('net-flow').textContent).toBe('20000');

    // Confirm Yes deletes card
    fireEvent.click(screen.getByRole('button', { name: /Remove Emergency GoTyme/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    await waitFor(() => {
      expect(screen.queryByText('Emergency GoTyme')).toBeNull();
    });
    expect(screen.getByTestId('safe-to-spend').textContent).toBe('0');
    expect(screen.getByTestId('net-flow').textContent).toBe('0');
  });

  it('tilts immediately on desktop hover and mobile touch without requiring a click', async () => {
    const { user } = await signUpUser({
      email: 'tilt@example.com',
      password: 'Password123',
      displayName: 'Tilt Tester',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, {
      displayName: 'Tilt Tester',
      email: user!.email,
    });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, onboardingCompleted: true },
      accounts: [
        {
          id: 'acc-tilt',
          bankKey: 'bpi',
          institutionName: 'BPI',
          accountName: 'BPI Tilt Card',
          accountType: 'checking',
          last4: '4821',
          expiry: '12/29',
          network: 'mastercard',
          balanceCents: 125000,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    });

    render(
      <FinanceProvider>
        <SingleSlotCarouselHost />
      </FinanceProvider>,
    );

    const frame = await waitFor(() => {
      const el = document.querySelector('.bank-card-frame') as HTMLElement | null;
      expect(el).toBeTruthy();
      return el!;
    });

    frame.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 300,
      bottom: 200,
      width: 300,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Desktop hover without clicking
    fireEvent.mouseMove(frame, { clientX: 260, clientY: 30 });
    expect(frame.className).toContain('tilting');
    expect(frame.style.transform).toContain('rotateX(');
    expect(frame.style.transform).toContain('rotateY(');

    fireEvent.mouseLeave(frame);
    expect(frame.className).not.toContain('tilting');
    expect(frame.style.transform).toBe('');

    // Mobile touch start/move
    fireEvent.touchStart(frame, { touches: [{ clientX: 40, clientY: 170 }] });
    expect(frame.className).toContain('tilting');
    expect(frame.style.transform).toContain('rotateX(');
    expect(frame.style.transform).toContain('rotateY(');
  });

  it('automatically converts bank card main balance when display currency changes and shows original currency subtitle', async () => {
    const { user } = await signUpUser({
      email: 'multicurrency@example.com',
      password: 'Password123',
      displayName: 'Multi Currency',
      legalVersion: '2026-12-v1',
    });
    const baseState = loadUserState(user!.id, {
      displayName: 'Multi Currency',
      email: user!.email,
    });
    saveUserState(user!.id, {
      ...baseState,
      profile: { ...baseState.profile, currency: 'PHP', onboardingCompleted: true },
      accounts: [
        {
          id: 'acc-aed',
          bankKey: 'bpi',
          institutionName: 'BPI',
          accountName: 'Dubai Savings',
          accountType: 'savings',
          currency: 'AED',
          last4: '1122',
          expiry: '12/29',
          network: 'visa',
          balanceCents: 10000, // $100 -> AED 367.25, PHP 5,600
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    });

    render(
      <FinanceProvider>
        <TestBankCardsHost />
      </FinanceProvider>,
    );

    expect(await screen.findByText('AED')).toBeTruthy();
    expect(screen.getByText('₱5,600.00')).toBeTruthy();
    expect(screen.getByText(/Orig: AED 367\.25/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Switch USD' }));
    expect(await screen.findByText('$100.00')).toBeTruthy();
    expect(screen.getByText(/Orig: AED 367\.25/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Switch AED' }));
    expect(await screen.findByText('AED 367.25')).toBeTruthy();
    expect(screen.queryByText(/Orig:/)).toBeNull();
  });
});
