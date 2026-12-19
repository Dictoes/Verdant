import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { parseToCents } from '../../engine/currency';

export function ScheduleBillModal() {
  const { state, scheduleBillOpen, setScheduleBillOpen, addMonthlyBill, formatAmt } = useFinance();
  const [name, setName] = useState('');
  const [amountInput, setAmountInput] = useState('75.00');
  const [dueDay, setDueDay] = useState('17');
  const [accountId, setAccountId] = useState(() => state.accounts[0]?.id ?? 'acc1');
  const [remindDaysBefore, setRemindDaysBefore] = useState('3');
  const [categoryName, setCategoryName] = useState('Utilities & Bills');

  if (!scheduleBillOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amountCents = parseToCents(amountInput);
    if (!name.trim() || amountCents <= 0) return;
    addMonthlyBill({
      name: name.trim(),
      amountCents,
      dueDay: Number.parseInt(dueDay, 10) || 17,
      accountId: accountId || state.accounts[0]?.id || 'acc1',
      remindDaysBefore: Number.parseInt(remindDaysBefore, 10) || 3,
      categoryName,
    });
    setName('');
    setAmountInput('75.00');
    setDueDay('17');
    setScheduleBillOpen(false);
  };

  return (
    <div className="modal-overlay" onClick={() => setScheduleBillOpen(false)}>
      <div className="modal-box fade-in" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '0.85rem',
            marginBottom: '1rem',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--ink)' }}>
              Schedule Monthly Bill Deadline
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              Monitored automatically against your linked bank balance.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setScheduleBillOpen(false)}
            className="icon-circle-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Close schedule bill modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack-sm">
          <div>
            <label className="field-label" htmlFor="bill-name-input">
              Bill / Payee Name
            </label>
            <input
              id="bill-name-input"
              className="input-dark"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Meralco Electric / Condo HOA"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="field-label" htmlFor="bill-amount-input">
                Amount (USD Base)
              </label>
              <input
                id="bill-amount-input"
                className="input-dark tabular-num"
                type="number"
                step="0.01"
                min="1"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="bill-dueday-input">
                Due Day (Today = {state.dayOfMonth})
              </label>
              <input
                id="bill-dueday-input"
                className="input-dark tabular-num"
                type="number"
                min="1"
                max="31"
                required
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="field-label" htmlFor="bill-account-select">
                Pay From Bank
              </label>
              <select
                id="bill-account-select"
                className="input-dark"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.institutionName} (•••• {a.last4}) · {formatAmt(a.balanceCents, { compact: true })}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="bill-remind-select">
                Notify Me
              </label>
              <select
                id="bill-remind-select"
                className="input-dark"
                value={remindDaysBefore}
                onChange={(e) => setRemindDaysBefore(e.target.value)}
              >
                <option value="1">1 day before due</option>
                <option value="3">3 days before due</option>
                <option value="5">5 days before due</option>
                <option value="7">7 days before due</option>
              </select>
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="bill-category-select">
              Category
            </label>
            <select
              id="bill-category-select"
              className="input-dark"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
            >
              <option value="Utilities & Bills">Utilities &amp; Bills</option>
              <option value="Housing">Housing</option>
              <option value="Subscriptions">Subscriptions</option>
              <option value="Transportation">Transportation</option>
              <option value="Debt Payment">Debt Payment</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.4rem' }}>
            <button
              type="button"
              className="btn-pill-dark"
              onClick={() => setScheduleBillOpen(false)}
            >
              Cancel
            </button>
            <button id="bill-submit-btn" type="submit" className="btn-pill-cta">
              Save &amp; Enable Alerts
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
