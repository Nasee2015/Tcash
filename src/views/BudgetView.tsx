import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PastelAccent } from '../types';
import { useExpense } from '../store/ExpenseContext';
import { EXPENSE_CATEGORIES, formatINR } from '../utils/format';
import { ModalSheet } from '../components/ModalSheet';

const ACCENT_CYCLE: PastelAccent[] = ['peach', 'mint', 'sky', 'lavender', 'amber', 'rose'];

export function BudgetView() {
  const { state, addBudget, updateBudgetLimit, deleteBudget } = useExpense();
  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [limit, setLimit] = useState('');
  const [period, setPeriod] = useState<'monthly' | 'weekly'>('monthly');

  const hide = state.hideNumbers;

  const allExpenseCategories = useMemo(
    () =>
      Array.from(
        new Set([...EXPENSE_CATEGORIES, ...state.customExpenseCategories])
      ),
    [state.customExpenseCategories]
  );

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of state.transactions) {
      if (tx.type === 'debit') {
        map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
      }
    }
    return map;
  }, [state.transactions]);

  const totalBudget = state.budgets.reduce((s, b) => s + b.limit, 0);
  const totalTrackedSpent = state.budgets.reduce(
    (s, b) => s + (spentByCategory.get(b.category) ?? 0),
    0
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(limit);
    if (!num || num <= 0) return;
    addBudget({
      category,
      limit: num,
      period,
      accent: ACCENT_CYCLE[state.budgets.length % ACCENT_CYCLE.length],
    });
    setLimit('');
    setModalOpen(false);
  };

  return (
    <div className="stack-md">
      <div className="section-head" style={{ marginBottom: 2 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: '1.1rem' }}>
            Budget Setting
          </h2>
          <span className="section-meta">
            Control category limits with real-time expense tracking
          </span>
        </div>
        <button
          type="button"
          className="btn-primary-glass"
          onClick={() => setModalOpen(true)}
        >
          <Plus size={16} />
          Add Budget
        </button>
      </div>

      {/* Overview */}
      <section className="glass-panel total-balance-card" style={{ marginTop: 0 }}>
        <div className="total-balance-top">
          <span className="total-balance-kicker">Total Budgeted</span>
          <span className="pill-tag info">{state.budgets.length} Categories</span>
        </div>
        <div className="total-balance-figure font-display tabular-nums" style={{ fontSize: '1.85rem' }}>
          {formatINR(totalBudget, hide)}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.82rem',
            marginBottom: 8,
            color: 'var(--ink-secondary)',
            fontWeight: 600,
          }}
        >
          <span>Spent: {formatINR(totalTrackedSpent, hide)}</span>
          <span>
            Remaining: {formatINR(Math.max(0, totalBudget - totalTrackedSpent), hide)}
          </span>
        </div>
        <div className="progress-track">
          <div
            className={`progress-fill ${
              totalBudget > 0 && totalTrackedSpent > totalBudget
                ? 'over'
                : totalBudget > 0 && totalTrackedSpent / totalBudget > 0.8
                  ? 'warn'
                  : 'good'
            }`}
            style={{
              width: `${
                totalBudget > 0
                  ? Math.min(100, Math.round((totalTrackedSpent / totalBudget) * 100))
                  : 0
              }%`,
            }}
          />
        </div>
      </section>

      {/* Budget Cards */}
      {state.budgets.length === 0 ? (
        <div className="glass-panel empty-state">
          No budgets set yet. Tap &ldquo;Add Budget&rdquo; to create your first spending cap.
        </div>
      ) : (
        <div className="stack-md">
          {state.budgets.map((item) => {
            const spent = spentByCategory.get(item.category) ?? 0;
            const ratio = item.limit > 0 ? spent / item.limit : 0;
            const pct = Math.min(100, Math.round(ratio * 100));
            const status =
              ratio > 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'good';

            return (
              <div
                key={item.id}
                className={`glass-card tint-${item.accent}`}
                style={{ padding: 16 }}
              >
                <div className="section-head" style={{ marginBottom: 8 }}>
                  <div>
                    <h3 className="section-title" style={{ fontSize: '0.95rem' }}>
                      {item.category}
                    </h3>
                    <span className="section-meta" style={{ textTransform: 'capitalize' }}>
                      {item.period} limit
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className={`pill-tag ${
                        status === 'over'
                          ? 'debit'
                          : status === 'warn'
                            ? 'warn'
                            : 'credit'
                      }`}
                    >
                      {status === 'over'
                        ? 'Over Budget'
                        : status === 'warn'
                          ? 'Near Limit'
                          : 'On Track'}
                    </span>
                    <button
                      type="button"
                      className="btn-icon-soft danger"
                      style={{ width: 28, height: 28 }}
                      onClick={() => deleteBudget(item.id)}
                      aria-label={`Delete ${item.category} budget`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    marginBottom: 8,
                    fontSize: '0.85rem',
                  }}
                >
                  <span className="tabular-nums" style={{ fontWeight: 700 }}>
                    {formatINR(spent, hide)}{' '}
                    <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>
                      of {formatINR(item.limit, hide)}
                    </span>
                  </span>
                  <span className="tabular-nums" style={{ fontWeight: 700 }}>
                    {Math.round(ratio * 100)}%
                  </span>
                </div>

                <div className="progress-track" style={{ marginBottom: 10 }}>
                  <div className={`progress-fill ${status}`} style={{ width: `${pct}%` }} />
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="filter-chip"
                    onClick={() => updateBudgetLimit(item.id, Math.max(500, item.limit - 500))}
                  >
                    -₹500
                  </button>
                  <button
                    type="button"
                    className="filter-chip"
                    onClick={() => updateBudgetLimit(item.id, item.limit + 500)}
                  >
                    +₹500
                  </button>
                  <button
                    type="button"
                    className="filter-chip"
                    onClick={() => updateBudgetLimit(item.id, item.limit + 2000)}
                  >
                    +₹2,000
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalSheet
        open={modalOpen}
        title="Add Budget Limit"
        onClose={() => setModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleAdd}>
          <div className="field-group">
            <label className="field-label" htmlFor="bud-cat">
              Expense Category
            </label>
            <select
              id="bud-cat"
              className="glass-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {allExpenseCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label className="field-label" htmlFor="bud-limit">
                Limit Amount (₹)
              </label>
              <input
                id="bud-limit"
                className="glass-input tabular-nums"
                type="number"
                min="1"
                placeholder="5000"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="bud-period">
                Period
              </label>
              <select
                id="bud-period"
                className="glass-select"
                value={period}
                onChange={(e) => setPeriod(e.target.value as 'monthly' | 'weekly')}
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn-primary-glass" style={{ padding: '12px 18px' }}>
            Save Budget
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
