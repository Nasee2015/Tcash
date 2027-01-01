import React, { useState } from 'react';
import { Calendar, Plus, Sparkles, Trash2 } from 'lucide-react';
import { PastelAccent } from '../types';
import { useExpense } from '../store/ExpenseContext';
import { formatINR } from '../utils/format';
import { ModalSheet } from '../components/ModalSheet';

const ACCENT_CYCLE: PastelAccent[] = ['mint', 'sky', 'lavender', 'peach', 'amber'];

export function SavingsView() {
  const { state, addSavingsGoal, contributeSavings, deleteSavingsGoal } = useExpense();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('');
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });

  const hide = state.hideNumbers;
  const totalSaved = state.savings.reduce((s, g) => s + g.savedAmount, 0);
  const totalTarget = state.savings.reduce((s, g) => s + g.targetAmount, 0);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(targetAmount);
    if (!title.trim() || !target || target <= 0) return;
    addSavingsGoal({
      title: title.trim(),
      targetAmount: target,
      savedAmount: Math.max(0, Number(savedAmount) || 0),
      targetDate,
      accent: ACCENT_CYCLE[state.savings.length % ACCENT_CYCLE.length],
    });
    setTitle('');
    setTargetAmount('');
    setSavedAmount('');
    setModalOpen(false);
  };

  return (
    <div className="stack-md">
      <div className="section-head" style={{ marginBottom: 2 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: '1.1rem' }}>
            Savings Plan
          </h2>
          <span className="section-meta">
            Build goals steadily with milestone progress
          </span>
        </div>
        <button
          type="button"
          className="btn-primary-glass"
          onClick={() => setModalOpen(true)}
        >
          <Plus size={16} />
          New Goal
        </button>
      </div>

      {/* Total Savings Summary */}
      <section className="glass-panel total-balance-card" style={{ marginTop: 0 }}>
        <div className="total-balance-top">
          <span className="total-balance-kicker">Total Saved</span>
          <span className="pill-tag credit">
            <Sparkles size={12} />
            {totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0}% of Goal
          </span>
        </div>
        <div className="total-balance-figure font-display tabular-nums" style={{ fontSize: '1.85rem' }}>
          {formatINR(totalSaved, hide)}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.82rem',
            color: 'var(--ink-secondary)',
            fontWeight: 600,
            marginBottom: 8,
          }}
        >
          <span>Target: {formatINR(totalTarget, hide)}</span>
          <span>To go: {formatINR(Math.max(0, totalTarget - totalSaved), hide)}</span>
        </div>
        <div className="progress-track">
          <div
            className="progress-fill good"
            style={{
              width: `${
                totalTarget > 0
                  ? Math.min(100, Math.round((totalSaved / totalTarget) * 100))
                  : 0
              }%`,
            }}
          />
        </div>
      </section>

      {/* Goals */}
      {state.savings.length === 0 ? (
        <div className="glass-panel empty-state">
          No savings goals yet. Start a plan for an emergency fund, trip, or gadget!
        </div>
      ) : (
        <div className="stack-md">
          {state.savings.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);

            return (
              <div
                key={goal.id}
                className={`glass-card tint-${goal.accent}`}
                style={{ padding: 16 }}
              >
                <div className="section-head" style={{ marginBottom: 8 }}>
                  <div>
                    <h3 className="section-title" style={{ fontSize: '0.96rem' }}>
                      {goal.title}
                    </h3>
                    <span
                      className="section-meta"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <Calendar size={12} /> Target: {goal.targetDate}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="pill-tag info tabular-nums">{pct}%</span>
                    <button
                      type="button"
                      className="btn-icon-soft danger"
                      style={{ width: 28, height: 28 }}
                      onClick={() => deleteSavingsGoal(goal.id)}
                      aria-label={`Delete ${goal.title}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                    fontSize: '0.85rem',
                  }}
                >
                  <span className="tabular-nums text-credit" style={{ fontWeight: 800 }}>
                    {formatINR(goal.savedAmount, hide)}
                  </span>
                  <span className="tabular-nums" style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>
                    Goal: {formatINR(goal.targetAmount, hide)}
                  </span>
                </div>

                <div className="progress-track" style={{ marginBottom: 10 }}>
                  <div className="progress-fill good" style={{ width: `${pct}%` }} />
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span className="section-meta tabular-nums">
                    {remaining === 0
                      ? 'Goal achieved!'
                      : `Left: ${formatINR(remaining, hide)}`}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="filter-chip"
                      onClick={() => contributeSavings(goal.id, 500)}
                    >
                      +₹500
                    </button>
                    <button
                      type="button"
                      className="filter-chip"
                      onClick={() => contributeSavings(goal.id, 2000)}
                    >
                      +₹2,000
                    </button>
                    <button
                      type="button"
                      className="filter-chip"
                      onClick={() => contributeSavings(goal.id, 5000)}
                    >
                      +₹5,000
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalSheet
        open={modalOpen}
        title="Create Savings Goal"
        onClose={() => setModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleAdd}>
          <div className="field-group">
            <label className="field-label" htmlFor="sav-title">
              Goal Name
            </label>
            <input
              id="sav-title"
              className="glass-input"
              placeholder="e.g. Emergency Fund, Dream Bike"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label className="field-label" htmlFor="sav-target">
                Target Amount (₹)
              </label>
              <input
                id="sav-target"
                className="glass-input tabular-nums"
                type="number"
                min="1"
                placeholder="50000"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sav-saved">
                Already Saved (₹)
              </label>
              <input
                id="sav-saved"
                className="glass-input tabular-nums"
                type="number"
                min="0"
                placeholder="0"
                value={savedAmount}
                onChange={(e) => setSavedAmount(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="sav-date">
              Target Date
            </label>
            <input
              id="sav-date"
              className="glass-input"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>

          <button type="submit" className="btn-primary-glass" style={{ padding: '12px 18px' }}>
            Save Goal
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
