import React, { useState } from 'react';
import { Bell, CalendarClock, Check, Plus, Trash2 } from 'lucide-react';
import { useExpense } from '../store/ExpenseContext';
import { formatINR } from '../utils/format';
import { ModalSheet } from '../components/ModalSheet';

export function RemindersView() {
  const { state, addReminder, toggleReminder, deleteReminder } = useExpense();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [frequency, setFrequency] = useState<'once' | 'monthly' | 'weekly'>('monthly');

  const hide = state.hideNumbers;
  const pendingCount = state.reminders.filter((r) => !r.completed).length;

  const sorted = [...state.reminders].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addReminder({
      title: title.trim(),
      amount: Number(amount) > 0 ? Number(amount) : undefined,
      dueDate,
      frequency,
      completed: false,
    });
    setTitle('');
    setAmount('');
    setModalOpen(false);
  };

  return (
    <div className="stack-md">
      <div className="section-head" style={{ marginBottom: 2 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: '1.1rem' }}>
            Reminders
          </h2>
          <span className="section-meta">
            {pendingCount} upcoming bill &amp; payment alerts
          </span>
        </div>
        <button
          type="button"
          className="btn-primary-glass"
          onClick={() => setModalOpen(true)}
        >
          <Plus size={16} />
          Add Reminder
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="glass-panel empty-state">
          No reminders scheduled yet.
        </div>
      ) : (
        <div className="stack-md">
          {sorted.map((rem) => (
            <div
              key={rem.id}
              className={`glass-card ${rem.completed ? 'tint-mint' : 'tint-sky'}`}
              style={{
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                opacity: rem.completed ? 0.7 : 1,
              }}
            >
              <div
                style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', minWidth: 0 }}
                onClick={() => toggleReminder(rem.id)}
              >
                <span className={`glass-checkbox ${rem.completed ? 'checked' : ''}`}>
                  {rem.completed && <Check size={14} strokeWidth={3} />}
                </span>
                <div style={{ minWidth: 0 }}>
                  <p
                    className="tx-title"
                    style={{
                      textDecoration: rem.completed ? 'line-through' : 'none',
                    }}
                  >
                    {rem.title}
                  </p>
                  <p className="tx-meta" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CalendarClock size={12} /> {rem.dueDate} ·{' '}
                    <span style={{ textTransform: 'capitalize' }}>{rem.frequency}</span>
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                {rem.amount !== undefined && (
                  <span className="pill-tag info tabular-nums">
                    {formatINR(rem.amount, hide)}
                  </span>
                )}
                <button
                  type="button"
                  className="btn-icon-soft danger"
                  style={{ width: 28, height: 28 }}
                  onClick={() => deleteReminder(rem.id)}
                  aria-label={`Delete ${rem.title}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="glass-panel" style={{ padding: '14px 16px', display: 'flex', gap: 10, alignItems: 'center' }}>
        <Bell size={18} style={{ color: '#2563eb', flexShrink: 0 }} />
        <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
          Pending reminders show a live badge count right on the Liquid Glass navigation bar.
        </span>
      </div>

      <ModalSheet
        open={modalOpen}
        title="New Payment Reminder"
        onClose={() => setModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleAdd}>
          <div className="field-group">
            <label className="field-label" htmlFor="rem-title">
              Reminder Title
            </label>
            <input
              id="rem-title"
              className="glass-input"
              placeholder="e.g. Water Bill, Rent Transfer"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label className="field-label" htmlFor="rem-amt">
                Amount (₹, Optional)
              </label>
              <input
                id="rem-amt"
                className="glass-input tabular-nums"
                type="number"
                min="0"
                placeholder="1200"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="rem-freq">
                Repeat
              </label>
              <select
                id="rem-freq"
                className="glass-select"
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as 'once' | 'monthly' | 'weekly')
                }
              >
                <option value="once">One-time</option>
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="rem-date">
              Due Date
            </label>
            <input
              id="rem-date"
              className="glass-input"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          <button type="submit" className="btn-primary-glass" style={{ padding: '12px 18px' }}>
            Save Reminder
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
