import React, { useState } from 'react';
import { AccountType, PastelAccent } from '../types';
import { useExpense } from '../store/ExpenseContext';
import { ModalSheet } from './ModalSheet';

interface AddAccountModalProps {
  open: boolean;
  onClose: () => void;
}

const ACCENTS: { id: PastelAccent; color: string }[] = [
  { id: 'sky', color: '#bae6fd' },
  { id: 'lavender', color: '#ddd6fe' },
  { id: 'mint', color: '#bbf7d0' },
  { id: 'peach', color: '#fed7aa' },
  { id: 'rose', color: '#fecdd3' },
  { id: 'amber', color: '#fde68a' },
];

export function AddAccountModal({ open, onClose }: AddAccountModalProps) {
  const { addAccount, state } = useExpense();
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [openingBalance, setOpeningBalance] = useState('');
  const [accent, setAccent] = useState<PastelAccent>('sky');
  const [selected, setSelected] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    addAccount({
      name: trimmed,
      subtitle: subtitle.trim() || undefined,
      type,
      openingBalance: Math.max(0, Number(openingBalance) || 0),
      accent,
      selected,
    });
    setName('');
    setSubtitle('');
    setOpeningBalance('');
    setType('bank');
    setSelected(true);
    onClose();
  };

  return (
    <ModalSheet open={open} title="Add Account" onClose={onClose}>
      <form className="form-stack" onSubmit={handleSubmit}>
        <div className="field-group">
          <label className="field-label" htmlFor="acc-name">
            Account Name
          </label>
          <input
            id="acc-name"
            className="glass-input"
            placeholder={`e.g. Account ${state.accounts.length + 1} · SBI Savings`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="form-row-2">
          <div className="field-group">
            <label className="field-label" htmlFor="acc-type">
              Account Type
            </label>
            <select
              id="acc-type"
              className="glass-select"
              value={type}
              onChange={(e) => setType(e.target.value as AccountType)}
            >
              <option value="bank">Bank Account</option>
              <option value="upi">UPI / Digital</option>
              <option value="cash">Cash Wallet</option>
              <option value="card">Debit / Credit Card</option>
              <option value="wallet">Other Wallet</option>
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="acc-opening">
              Opening Balance (₹)
            </label>
            <input
              id="acc-opening"
              className="glass-input tabular-nums"
              type="number"
              min="0"
              step="any"
              placeholder="0"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
            />
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="acc-sub">
            Short Note / Last 4 Digits (Optional)
          </label>
          <input
            id="acc-sub"
            className="glass-input"
            placeholder="e.g. Salary A/C •• 9120"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />
        </div>

        <div className="field-group">
          <span className="field-label">Glass Card Tint</span>
          <div className="accent-swatch-row">
            {ACCENTS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`accent-swatch ${accent === item.id ? 'active' : ''}`}
                style={{ background: item.color }}
                onClick={() => setAccent(item.id)}
                aria-label={`Select ${item.id} tint`}
              />
            ))}
          </div>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            fontSize: '0.84rem',
            fontWeight: 600,
            color: 'var(--ink-secondary)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => setSelected(e.target.checked)}
          />
          Include in Total Balance immediately
        </label>

        <button type="submit" className="btn-primary-glass" style={{ padding: '12px 18px' }}>
          Save Account
        </button>
      </form>
    </ModalSheet>
  );
}
