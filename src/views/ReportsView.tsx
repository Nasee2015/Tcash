import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Download,
  Search,
  Trash2,
} from 'lucide-react';
import { useExpense } from '../store/ExpenseContext';
import { formatINR, formatShortDate, formatSignedINR } from '../utils/format';
import { ReportGraphModal } from '../components/ReportGraphModal';
import {
  DetailReportModal,
  DetailReportMode,
} from '../components/DetailReportModal';

export function ReportsView() {
  const { state, accountSummaries, deleteTransaction } = useExpense();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'credit' | 'debit' | 'transfer'>('all');
  const [graphOpen, setGraphOpen] = useState(false);
  const [detailReport, setDetailReport] = useState<{
    open: boolean;
    mode: DetailReportMode;
  }>({ open: false, mode: 'income' });
  const hide = state.hideNumbers;

  const accountNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of state.accounts) map.set(acc.id, acc.name);
    return map;
  }, [state.accounts]);

  const { totalIncome, totalExpense, categoryBreakdown } = useMemo(() => {
    let income = 0;
    let expense = 0;
    const catMap = new Map<string, number>();

    for (const tx of state.transactions) {
      if (tx.type === 'credit') {
        income += tx.amount;
      } else if (tx.type === 'debit') {
        expense += tx.amount;
        catMap.set(tx.category, (catMap.get(tx.category) ?? 0) + tx.amount);
      }
    }

    const breakdown = Array.from(catMap.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: expense > 0 ? Math.round((amount / expense) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return { totalIncome: income, totalExpense: expense, categoryBreakdown: breakdown };
  }, [state.transactions]);

  const netCashflow = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.max(0, Math.round((netCashflow / totalIncome) * 100)) : 0;

  const totalSaved = useMemo(
    () => state.savings.reduce((sum, g) => sum + g.savedAmount, 0),
    [state.savings]
  );
  const totalSavingsTarget = useMemo(
    () => state.savings.reduce((sum, g) => sum + g.targetAmount, 0),
    [state.savings]
  );
  const savingsProgress =
    totalSavingsTarget > 0
      ? Math.round((totalSaved / totalSavingsTarget) * 100)
      : 0;

  const filteredTx = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (!q) return true;
        const accName = (accountNameMap.get(tx.accountId) ?? '').toLowerCase();
        return (
          tx.category.toLowerCase().includes(q) ||
          tx.note.toLowerCase().includes(q) ||
          accName.includes(q)
        );
      });
  }, [state.transactions, typeFilter, query, accountNameMap]);

  const exportCsv = () => {
    const headers = ['Date', 'Type', 'Account', 'Category', 'Note', 'Amount (INR)'];
    const rows = filteredTx.map((tx) => [
      new Date(tx.date).toLocaleString('en-IN'),
      tx.type,
      accountNameMap.get(tx.accountId) ?? '',
      tx.category,
      `"${tx.note.replace(/"/g, '""')}"`,
      tx.type === 'credit' ? tx.amount : -tx.amount,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'expense-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalFlow = totalIncome + totalExpense;
  const incomePct = totalFlow > 0 ? Math.round((totalIncome / totalFlow) * 100) : 50;

  return (
    <div className="stack-md">
      <div className="section-head" style={{ marginBottom: 2 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: '1.1rem' }}>
            Financial Reports
          </h2>
          <span className="section-meta">
            Cashflow analytics across {accountSummaries.length} accounts
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="btn-primary-glass"
            onClick={() => setGraphOpen(true)}
          >
            <BarChart3 size={14} />
            Graph
          </button>
          <button type="button" className="btn-glass" onClick={exportCsv}>
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Interactive KPI Grid */}
      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        <button
          type="button"
          className="glass-card kpi-card kpi-clickable tint-mint"
          onClick={() => setDetailReport({ open: true, mode: 'income' })}
        >
          <div className="kpi-label-row">
            <span className="kpi-label">Total Income</span>
            <ChevronRight size={13} className="kpi-chevron" />
          </div>
          <div className="kpi-value text-credit tabular-nums">
            {formatINR(totalIncome, hide)}
          </div>
          <div className="kpi-sub">Pie &amp; Bar report</div>
        </button>

        <button
          type="button"
          className="glass-card kpi-card kpi-clickable tint-rose"
          onClick={() => setDetailReport({ open: true, mode: 'expense' })}
        >
          <div className="kpi-label-row">
            <span className="kpi-label">Total Expense</span>
            <ChevronRight size={13} className="kpi-chevron" />
          </div>
          <div className="kpi-value text-debit tabular-nums">
            {formatINR(totalExpense, hide)}
          </div>
          <div className="kpi-sub">Pie &amp; Bar report</div>
        </button>

        <button
          type="button"
          className="glass-card kpi-card kpi-clickable tint-lavender"
          onClick={() => setDetailReport({ open: true, mode: 'savings' })}
        >
          <div className="kpi-label-row">
            <span className="kpi-label">Savings</span>
            <ChevronRight size={13} className="kpi-chevron" />
          </div>
          <div className="kpi-value tabular-nums" style={{ color: '#4f46e5' }}>
            {formatINR(totalSaved, hide)}
          </div>
          <div className="kpi-sub">
            {hide ? '••%' : `${savingsProgress}% of goal`} · Pie &amp; Graph
          </div>
        </button>

        <div className="glass-card kpi-card tint-sky">
          <div className="kpi-label">Net Cashflow</div>
          <div
            className={`kpi-value tabular-nums ${
              netCashflow >= 0 ? 'text-credit' : 'text-debit'
            }`}
          >
            {formatINR(netCashflow, hide)}
          </div>
          <div className="kpi-sub">
            Savings Rate: {hide ? '••%' : `${savingsRate}%`}
          </div>
        </div>
      </div>

      {/* Income vs Expense Ratio Bar */}
      <section className="glass-panel" style={{ padding: 18 }}>
        <div className="section-head" style={{ marginBottom: 10 }}>
          <h3 className="section-title">Income vs Expense Ratio</h3>
          <span className="section-meta tabular-nums">
            {incomePct}% In · {100 - incomePct}% Out
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            height: 14,
            borderRadius: 999,
            overflow: 'hidden',
            background: 'rgba(148,163,184,0.2)',
            gap: 3,
          }}
        >
          <div
            style={{
              width: `${incomePct}%`,
              background: 'linear-gradient(90deg, #34d399, #10b981)',
              borderRadius: 999,
            }}
          />
          <div
            style={{
              width: `${100 - incomePct}%`,
              background: 'linear-gradient(90deg, #fb7185, #e11d48)',
              borderRadius: 999,
            }}
          />
        </div>
      </section>

      {/* Spending by Category */}
      <section className="glass-panel" style={{ padding: 18 }}>
        <div className="section-head">
          <h3 className="section-title">Spending by Category</h3>
          <span className="section-meta">{categoryBreakdown.length} categories</span>
        </div>
        {categoryBreakdown.length === 0 ? (
          <div className="empty-state">No expenses recorded yet.</div>
        ) : (
          <div className="stack-md">
            {categoryBreakdown.map((item) => (
              <div key={item.category}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                    fontSize: '0.84rem',
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{item.category}</span>
                  <span className="tabular-nums" style={{ fontWeight: 700 }}>
                    {formatINR(item.amount, hide)}{' '}
                    <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>
                      ({item.pct}%)
                    </span>
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${item.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Complete Transaction History */}
      <section className="glass-panel" style={{ padding: 18 }}>
        <div className="section-head">
          <h3 className="section-title">All Transactions ({filteredTx.length})</h3>
        </div>

        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 13,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--ink-muted)',
            }}
          />
          <input
            className="glass-input"
            style={{ paddingLeft: 36 }}
            placeholder="Search category, note, or account..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="segmented-bar">
          {(['all', 'credit', 'debit', 'transfer'] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`segmented-btn ${typeFilter === t ? 'active' : ''}`}
              onClick={() => setTypeFilter(t)}
            >
              {t === 'all'
                ? 'All'
                : t === 'credit'
                  ? 'Credits'
                  : t === 'debit'
                    ? 'Debits'
                    : 'Self'}
            </button>
          ))}
        </div>

        {filteredTx.length === 0 ? (
          <div className="empty-state">No matching transactions found.</div>
        ) : (
          <div className="tx-list">
            {filteredTx.map((tx) => (
              <div key={tx.id} className="tx-row">
                <div className="tx-left">
                  <span className={`tx-badge ${tx.type}`}>
                    {tx.type === 'credit' ? (
                      <ArrowDownLeft size={17} />
                    ) : tx.type === 'debit' ? (
                      <ArrowUpRight size={17} />
                    ) : (
                      <ArrowLeftRight size={16} />
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <p className="tx-title">{tx.note || tx.category}</p>
                    <p className="tx-meta">
                      {tx.type === 'transfer'
                        ? `${accountNameMap.get(tx.accountId) ?? 'Account'} → ${
                            accountNameMap.get(tx.toAccountId ?? '') ?? 'Account'
                          }`
                        : `${tx.category} · ${accountNameMap.get(tx.accountId) ?? 'Account'}`}{' '}
                      · {formatShortDate(tx.date)}
                    </p>
                  </div>
                </div>
                <div className="tx-right">
                  <span
                    className={`tx-amount tabular-nums ${
                      tx.type === 'credit'
                        ? 'text-credit'
                        : tx.type === 'debit'
                          ? 'text-debit'
                          : 'text-transfer'
                    }`}
                  >
                    {formatSignedINR(tx.amount, tx.type, hide)}
                  </span>
                  <button
                    type="button"
                    className="btn-icon-soft danger"
                    style={{ width: 28, height: 28 }}
                    onClick={() => deleteTransaction(tx.id)}
                    aria-label="Delete transaction"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <ReportGraphModal
        open={graphOpen}
        onClose={() => setGraphOpen(false)}
        transactions={state.transactions}
        hideNumbers={hide}
      />

      <DetailReportModal
        open={detailReport.open}
        mode={detailReport.mode}
        onChangeMode={(mode) => setDetailReport({ open: true, mode })}
        onClose={() => setDetailReport((prev) => ({ ...prev, open: false }))}
        transactions={state.transactions}
        savings={state.savings}
        hideNumbers={hide}
      />
    </div>
  );
}
