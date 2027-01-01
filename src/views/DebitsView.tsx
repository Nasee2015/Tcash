import React, { useMemo, useState } from 'react';
import {
  Landmark,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { DebitDirection, DebitEntry } from '../types';
import { useExpense } from '../store/ExpenseContext';
import { formatINR } from '../utils/format';
import { ModalSheet } from '../components/ModalSheet';

const DIRECTION_LABELS: Record<DebitDirection, string> = {
  i_owe: 'I Owe',
  owed_to_me: 'Owed to Me',
  recurring_emi: 'EMI / Recurring',
};

export function DebitsView() {
  const {
    state,
    addDebitEntry,
    updateDebitAccount,
    recordDebitPayment,
    deleteDebitEntry,
  } = useExpense();

  const [filter, setFilter] = useState<'all' | DebitDirection>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [payModal, setPayModal] = useState<{
    entry: DebitEntry | null;
    amount: string;
    accountId: string;
  }>({ entry: null, amount: '', accountId: '' });
  const [toast, setToast] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [party, setParty] = useState('');
  const [direction, setDirection] = useState<DebitDirection>('i_owe');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState(state.accounts[0]?.id ?? '');

  const hide = state.hideNumbers;

  const accountMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of state.accounts) map.set(acc.id, acc.name);
    return map;
  }, [state.accounts]);

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const { totalPayable, totalReceivable } = useMemo(() => {
    let payable = 0;
    let receivable = 0;
    for (const d of state.debits) {
      if (d.settled) continue;
      const rem = Math.max(0, d.amount - d.paidAmount);
      if (d.direction === 'owed_to_me') receivable += rem;
      else payable += rem;
    }
    return { totalPayable: payable, totalReceivable: receivable };
  }, [state.debits]);

  const list = useMemo(
    () =>
      state.debits.filter((d) =>
        filter === 'all' ? true : d.direction === filter
      ),
    [state.debits, filter]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || !num || num <= 0) return;
    addDebitEntry({
      title: title.trim(),
      party: party.trim() || 'General',
      direction,
      amount: num,
      paidAmount: 0,
      dueDate,
      settled: false,
      accountId: accountId || state.accounts[0]?.id,
    });
    setTitle('');
    setParty('');
    setAmount('');
    setModalOpen(false);
  };

  const openPaySheet = (entry: DebitEntry) => {
    const rem = Math.max(0, entry.amount - entry.paidAmount);
    setPayModal({
      entry,
      amount: String(rem),
      accountId: entry.accountId || state.accounts[0]?.id || '',
    });
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal.entry) return;
    const val = Number(payModal.amount);
    if (!val || val <= 0) return;
    const entry = payModal.entry;
    const accId = payModal.accountId || entry.accountId || state.accounts[0]?.id;
    const remaining = Math.max(0, entry.amount - entry.paidAmount);
    const applied = Math.min(remaining, val);

    recordDebitPayment(entry.id, applied, accId);

    if (accId) {
      const accName = accountMap.get(accId) ?? 'Bank Account';
      const verb = entry.direction === 'owed_to_me' ? 'Credited' : 'Debited';
      showNotice(`${verb} ${formatINR(applied, hide)} ${entry.direction === 'owed_to_me' ? 'to' : 'from'} ${accName}`);
    }
    setPayModal({ entry: null, amount: '', accountId: '' });
  };

  return (
    <div className="stack-md">
      <div className="section-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: '0.98rem' }}>
            Debits &amp; Owe
          </h2>
          <span className="section-meta">
            Linked to Bank Accounts · Auto-updates balance on payment
          </span>
        </div>
        <button
          type="button"
          className="btn-primary-glass"
          onClick={() => {
            setAccountId(state.accounts[0]?.id ?? '');
            setModalOpen(true);
          }}
        >
          <Plus size={13} />
          Add Owe
        </button>
      </div>

      {toast && (
        <div
          className="glass-card tint-sky"
          role="status"
          style={{
            padding: '9px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: '0.78rem',
            fontWeight: 600,
            color: '#1e40af',
          }}
        >
          <Landmark size={14} />
          <span>{toast}</span>
        </div>
      )}

      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="glass-card kpi-card tint-rose">
          <div className="kpi-label">Pending Payable / I Owe</div>
          <div className="kpi-value text-debit tabular-nums">
            {formatINR(totalPayable, hide)}
          </div>
        </div>
        <div className="glass-card kpi-card tint-mint">
          <div className="kpi-label">Owed to Me</div>
          <div className="kpi-value text-credit tabular-nums">
            {formatINR(totalReceivable, hide)}
          </div>
        </div>
      </div>

      <div className="segmented-bar" style={{ marginBottom: 0 }}>
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'i_owe', label: 'I Owe' },
            { id: 'recurring_emi', label: 'EMIs' },
            { id: 'owed_to_me', label: 'Owed to Me' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`segmented-btn ${filter === tab.id ? 'active' : ''}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="glass-panel empty-state">
          No debit or owe entries in this view.
        </div>
      ) : (
        <div className="stack-md">
          {list.map((entry) => {
            const pct =
              entry.amount > 0
                ? Math.min(100, Math.round((entry.paidAmount / entry.amount) * 100))
                : 0;
            const remaining = Math.max(0, entry.amount - entry.paidAmount);
            const linkedAccountId = entry.accountId || state.accounts[0]?.id || '';
            const isIncoming = entry.direction === 'owed_to_me';

            return (
              <div
                key={entry.id}
                className={`glass-card ${
                  isIncoming ? 'tint-mint' : 'tint-rose'
                }`}
                style={{ padding: 13, opacity: entry.settled ? 0.72 : 1 }}
              >
                <div className="section-head" style={{ marginBottom: 6 }}>
                  <div>
                    <h3
                      className="section-title"
                      style={{
                        fontSize: '0.88rem',
                        textDecoration: entry.settled ? 'line-through' : 'none',
                      }}
                    >
                      {entry.title}
                    </h3>
                    <span className="section-meta">
                      {entry.party} · Due {entry.dueDate}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span
                      className={`pill-tag ${
                        entry.settled
                          ? 'credit'
                          : isIncoming
                            ? 'info'
                            : 'debit'
                      }`}
                    >
                      {entry.settled ? 'Settled' : DIRECTION_LABELS[entry.direction]}
                    </span>
                    <button
                      type="button"
                      className="btn-icon-soft danger"
                      style={{ width: 25, height: 25 }}
                      onClick={() => deleteDebitEntry(entry.id)}
                      aria-label={`Delete ${entry.title}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {/* Linked Bank Account Selector Row */}
                {state.accounts.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      marginBottom: 8,
                    }}
                  >
                    <Landmark size={13} style={{ color: '#2563eb', flexShrink: 0 }} />
                    <span className="section-meta" style={{ flexShrink: 0 }}>
                      {isIncoming ? 'Receive to:' : 'Pay from:'}
                    </span>
                    <select
                      aria-label={`Linked bank account for ${entry.title}`}
                      className="glass-select"
                      style={{
                        padding: '4px 8px',
                        fontSize: '0.73rem',
                        fontWeight: 600,
                        borderRadius: 9,
                        maxWidth: 210,
                      }}
                      value={linkedAccountId}
                      onChange={(e) => updateDebitAccount(entry.id, e.target.value)}
                    >
                      {state.accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                    fontSize: '0.78rem',
                  }}
                >
                  <span className="tabular-nums" style={{ fontWeight: 700 }}>
                    {isIncoming ? 'Received' : 'Paid'}:{' '}
                    {formatINR(entry.paidAmount, hide)} / {formatINR(entry.amount, hide)}
                  </span>
                  <span
                    className="tabular-nums"
                    style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}
                  >
                    Left: {formatINR(remaining, hide)}
                  </span>
                </div>

                <div className="progress-track" style={{ marginBottom: 9 }}>
                  <div
                    className={`progress-fill ${entry.settled ? 'good' : ''}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {!entry.settled && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={isIncoming ? 'btn-income' : 'btn-expense'}
                      style={{ padding: '6px 11px', fontSize: '0.74rem', borderRadius: 999 }}
                      onClick={() => openPaySheet(entry)}
                    >
                      <Wallet size={12} />
                      {isIncoming ? 'Receive to Bank' : 'Pay from Bank'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add New Owe / Debit Modal */}
      <ModalSheet
        open={modalOpen}
        title="Add Owe / EMI / Due"
        onClose={() => setModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleAdd}>
          <div className="field-group">
            <label className="field-label" htmlFor="deb-title">
              Title
            </label>
            <input
              id="deb-title"
              className="glass-input"
              placeholder="e.g. Home Loan EMI, Credit Card Bill"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label className="field-label" htmlFor="deb-dir">
                Type
              </label>
              <select
                id="deb-dir"
                className="glass-select"
                value={direction}
                onChange={(e) => setDirection(e.target.value as DebitDirection)}
              >
                <option value="i_owe">I Owe</option>
                <option value="recurring_emi">EMI / Recurring</option>
                <option value="owed_to_me">Owed to Me</option>
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="deb-amt">
                Amount (₹)
              </label>
              <input
                id="deb-amt"
                className="glass-input tabular-nums"
                type="number"
                min="1"
                placeholder="2500"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="deb-acc">
              Linked Bank Account ({direction === 'owed_to_me' ? 'Receive into' : 'Pay from'})
            </label>
            <select
              id="deb-acc"
              className="glass-select"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              {state.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label className="field-label" htmlFor="deb-party">
                Person / Bank
              </label>
              <input
                id="deb-party"
                className="glass-input"
                placeholder="e.g. HDFC Bank, Rahul"
                value={party}
                onChange={(e) => setParty(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="deb-due">
                Due Date
              </label>
              <input
                id="deb-due"
                className="glass-input"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn-primary-glass" style={{ padding: '11px 16px' }}>
            Save Entry
          </button>
        </form>
      </ModalSheet>

      {/* Pay from / Receive into Bank Account Modal */}
      <ModalSheet
        open={payModal.entry !== null}
        title={
          payModal.entry?.direction === 'owed_to_me'
            ? 'Receive Payment to Bank'
            : 'Pay Owe from Bank'
        }
        onClose={() => setPayModal({ entry: null, amount: '', accountId: '' })}
      >
        {payModal.entry && (
          <form className="form-stack" onSubmit={handlePaySubmit}>
            <div className="section-meta">
              <strong>{payModal.entry.title}</strong> · {payModal.entry.party}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="pay-acc">
                {payModal.entry.direction === 'owed_to_me'
                  ? 'Credit to Bank Account'
                  : 'Debit from Bank Account'}
              </label>
              <select
                id="pay-acc"
                className="glass-select"
                value={payModal.accountId}
                onChange={(e) =>
                  setPayModal((prev) => ({ ...prev, accountId: e.target.value }))
                }
                required
              >
                {state.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="pay-amt">
                Amount (₹)
              </label>
              <input
                id="pay-amt"
                className="glass-input tabular-nums"
                style={{ fontSize: '1.1rem', fontWeight: 700 }}
                type="number"
                min="1"
                max={Math.max(1, payModal.entry.amount - payModal.entry.paidAmount)}
                step="any"
                value={payModal.amount}
                onChange={(e) =>
                  setPayModal((prev) => ({ ...prev, amount: e.target.value }))
                }
                required
                autoFocus
              />
            </div>

            <button
              type="submit"
              className={
                payModal.entry.direction === 'owed_to_me'
                  ? 'btn-income'
                  : 'btn-expense'
              }
              style={{ width: '100%', padding: '11px 14px' }}
            >
              {payModal.entry.direction === 'owed_to_me'
                ? 'Receive & Credit Account'
                : 'Pay & Debit Account'}
            </button>
          </form>
        )}
      </ModalSheet>
    </div>
  );
}
