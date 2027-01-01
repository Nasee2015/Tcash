import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  Minus,
  Plus,
  Trash2,
} from 'lucide-react';
import { TransactionType } from '../types';
import { useExpense } from '../store/ExpenseContext';
import { formatINR, formatShortDate, formatSignedINR } from '../utils/format';

interface HomeViewProps {
  onOpenAddAccount: () => void;
  onOpenAddTransaction: (type: TransactionType) => void;
  onNavigateReports: () => void;
}

type TxFilterMode = 'all' | 'credit' | 'debit' | 'transfer' | 'my_accounts';

export function HomeView({
  onOpenAddAccount,
  onOpenAddTransaction,
  onNavigateReports,
}: HomeViewProps) {
  const {
    state,
    accountSummaries,
    selectedSummaries,
    totalSelectedBalance,
    totalSelectedCredited,
    totalSelectedDebited,
    toggleHideNumbers,
    toggleAccountSelected,
    selectAllAccounts,
    deleteAccount,
    deleteTransaction,
  } = useExpense();

  const [txFilter, setTxFilter] = useState<TxFilterMode>('all');
  const [selectedAccountFilter, setSelectedAccountFilter] = useState<string>('selected');

  const hide = state.hideNumbers;
  const allSelected =
    accountSummaries.length > 0 &&
    selectedSummaries.length === accountSummaries.length;

  const accountNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of state.accounts) {
      map.set(acc.id, acc.name);
    }
    return map;
  }, [state.accounts]);

  const latestFive = useMemo(() => {
    const sorted = [...state.transactions].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    const selectedIds = new Set(
      state.accounts.filter((a) => a.selected).map((a) => a.id)
    );

    const filtered = sorted.filter((tx) => {
      if (txFilter === 'credit') return tx.type === 'credit';
      if (txFilter === 'debit') return tx.type === 'debit';
      if (txFilter === 'transfer') return tx.type === 'transfer';
      if (txFilter === 'my_accounts') {
        if (selectedAccountFilter === 'selected') {
          return (
            selectedIds.has(tx.accountId) ||
            (tx.toAccountId !== undefined && selectedIds.has(tx.toAccountId))
          );
        }
        return (
          tx.accountId === selectedAccountFilter ||
          tx.toAccountId === selectedAccountFilter
        );
      }
      return true;
    });

    return filtered.slice(0, 5);
  }, [state.transactions, state.accounts, txFilter, selectedAccountFilter]);

  return (
    <div>
      {/* Compact Header Row: View Balance + Hide + Add Account */}
      <div className="section-head" style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h2 className="section-title" style={{ fontSize: '0.94rem' }}>
            Accounts
          </h2>
          {accountSummaries.length > 0 && (
            <button
              type="button"
              className="filter-chip"
              onClick={() => selectAllAccounts(!allSelected)}
            >
              {allSelected ? 'None' : 'All'}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`btn-glass ${hide ? 'active-toggle' : ''}`}
            onClick={toggleHideNumbers}
            aria-pressed={hide}
          >
            {hide ? <Eye size={13} /> : <EyeOff size={13} />}
            {hide ? 'Show' : 'Hide'}
          </button>
          <button
            type="button"
            className="btn-primary-glass"
            onClick={onOpenAddAccount}
          >
            <Plus size={13} />
            Account
          </button>
        </div>
      </div>

      {/* Compact Account Rows */}
      {accountSummaries.length === 0 ? (
        <div className="glass-panel empty-state" style={{ marginBottom: 10 }}>
          <p style={{ margin: '0 0 10px' }}>
            No accounts yet. Add your first bank or wallet account to start tracking.
          </p>
          <button
            type="button"
            className="btn-primary-glass"
            onClick={onOpenAddAccount}
          >
            <Plus size={13} />
            Add First Account
          </button>
        </div>
      ) : (
        <div className="accounts-list">
          {accountSummaries.map(({ account, credited, debited, balance }) => (
            <div
              key={account.id}
              role="checkbox"
              tabIndex={0}
              aria-checked={account.selected}
              className={`glass-card account-row-card tint-${account.accent} ${
                account.selected ? 'is-selected' : 'is-unselected'
              }`}
              onClick={() => toggleAccountSelected(account.id)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  toggleAccountSelected(account.id);
                }
              }}
            >
              <div className="account-left">
                <span
                  className={`glass-checkbox ${account.selected ? 'checked' : ''}`}
                  aria-hidden="true"
                >
                  {account.selected && <Check size={12} strokeWidth={3} />}
                </span>

                <div style={{ minWidth: 0 }}>
                  <p className="account-name">{account.name}</p>
                  <div className="account-inline-stats tabular-nums">
                    <span className="text-credit">
                      Cr {formatINR(credited, hide)}
                    </span>
                    <span style={{ color: 'var(--ink-muted)' }}>·</span>
                    <span className="text-debit">
                      Dr {formatINR(debited, hide)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="account-right">
                <div className="account-balance-col">
                  <span className="account-balance-label">Balance</span>
                  <span
                    className={`account-balance-value tabular-nums ${
                      hide ? 'masked-blur' : ''
                    }`}
                  >
                    {formatINR(balance, hide)}
                  </span>
                </div>

                {accountSummaries.length > 1 && (
                  <button
                    type="button"
                    className="btn-icon-soft danger"
                    style={{ width: 24, height: 24 }}
                    title={`Delete ${account.name}`}
                    aria-label={`Delete ${account.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteAccount(account.id);
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Compact Total Balance Strip (Selected Accounts Only) */}
      <section className="glass-panel total-balance-card" aria-label="Total balance">
        <div className="total-compact-row">
          <div>
            <div className="total-balance-kicker">Total Balance</div>
            <div className="section-meta">
              {selectedSummaries.length > 0
                ? `${selectedSummaries.length} of ${accountSummaries.length} selected`
                : 'Tick an account above'}
            </div>
          </div>

          <div
            className={`total-balance-figure font-display tabular-nums ${
              hide ? 'masked-blur' : ''
            }`}
          >
            {formatINR(totalSelectedBalance, hide)}
          </div>
        </div>

        <div className="total-sub-row tabular-nums">
          <span>
            Credited{' '}
            <strong className="text-credit">
              {formatINR(totalSelectedCredited, hide)}
            </strong>
          </span>
          <span>
            Debited{' '}
            <strong className="text-debit">
              {formatINR(totalSelectedDebited, hide)}
            </strong>
          </span>
        </div>
      </section>

      {/* Compact Action Row: Income / Expense / Self Transfer */}
      <div className="action-split-row three-col">
        <button
          type="button"
          className="btn-income"
          onClick={() => onOpenAddTransaction('credit')}
        >
          <Plus size={14} strokeWidth={2.5} />
          Income
        </button>

        <button
          type="button"
          className="btn-expense"
          onClick={() => onOpenAddTransaction('debit')}
        >
          <Minus size={14} strokeWidth={2.5} />
          Expense
        </button>

        <button
          type="button"
          className="btn-transfer"
          onClick={() => onOpenAddTransaction('transfer')}
        >
          <ArrowLeftRight size={14} strokeWidth={2.3} />
          Self Transfer
        </button>
      </div>

      {/* Compact Latest 5 Transactions */}
      <section className="glass-panel" style={{ padding: '12px 13px' }}>
        <div className="section-head" style={{ marginBottom: 8 }}>
          <h3 className="section-title">Latest 5 Transactions</h3>
          <button
            type="button"
            className="filter-chip"
            onClick={onNavigateReports}
          >
            All ({state.transactions.length})
          </button>
        </div>

        <div className="segmented-bar" role="tablist" aria-label="Transaction filters">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'credit', label: 'Credit' },
              { id: 'debit', label: 'Debit' },
              { id: 'transfer', label: 'Self' },
              { id: 'my_accounts', label: 'Accounts' },
            ] as { id: TxFilterMode; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={txFilter === tab.id}
              className={`segmented-btn ${txFilter === tab.id ? 'active' : ''}`}
              onClick={() => setTxFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {txFilter === 'my_accounts' && (
          <div className="account-filter-pills">
            <button
              type="button"
              className={`filter-chip ${
                selectedAccountFilter === 'selected' ? 'active' : ''
              }`}
              onClick={() => setSelectedAccountFilter('selected')}
            >
              Selected ({selectedSummaries.length})
            </button>
            {state.accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                className={`filter-chip ${
                  selectedAccountFilter === acc.id ? 'active' : ''
                }`}
                onClick={() => setSelectedAccountFilter(acc.id)}
              >
                {acc.name}
              </button>
            ))}
          </div>
        )}

        {latestFive.length === 0 ? (
          <div className="empty-state">No transactions in this filter.</div>
        ) : (
          <div className="tx-list">
            {latestFive.map((tx) => (
              <div key={tx.id} className="tx-row">
                <div className="tx-left">
                  <span className={`tx-badge ${tx.type}`}>
                    {tx.type === 'credit' ? (
                      <ArrowDownLeft size={14} />
                    ) : tx.type === 'debit' ? (
                      <ArrowUpRight size={14} />
                    ) : (
                      <ArrowLeftRight size={14} />
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <p className="tx-title">{tx.note || tx.category}</p>
                    <p className="tx-meta">
                      {tx.type === 'transfer'
                        ? `${accountNameMap.get(tx.accountId) ?? 'Account'} → ${
                            accountNameMap.get(tx.toAccountId ?? '') ?? 'Account'
                          }`
                        : accountNameMap.get(tx.accountId) ?? 'Account'}{' '}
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
                    style={{ width: 24, height: 24 }}
                    title="Delete transaction"
                    aria-label="Delete transaction"
                    onClick={() => deleteTransaction(tx.id)}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
