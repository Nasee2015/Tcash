import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Plus, ShoppingCart } from 'lucide-react';
import { PurchasePriority, TransactionType } from '../types';
import { useExpense } from '../store/ExpenseContext';
import { EXPENSE_CATEGORIES, formatINR, INCOME_CATEGORIES } from '../utils/format';
import { ModalSheet } from './ModalSheet';

interface AddTransactionModalProps {
  open: boolean;
  initialType: TransactionType;
  onClose: () => void;
}

const QUICK_AMOUNTS = [100, 500, 1000, 5000];
const NEW_PERSON_VALUE = '__new__';
const NEW_PURCHASE_VALUE = '__new_purchase__';
const ADD_CATEGORY_VALUE = '__add_category__';

function toLocalDateTimeInput(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function defaultRefundDateTime(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return toLocalDateTimeInput(d);
}

export function AddTransactionModal({
  open,
  initialType,
  onClose,
}: AddTransactionModalProps) {
  const {
    state,
    addTransaction,
    addDebitEntry,
    addToExistingDebit,
    recordDebitPayment,
    addPurchaseItem,
    markPurchaseBought,
    addBudget,
    addCustomCategory,
    addReminder,
  } = useExpense();

  const [type, setType] = useState<TransactionType>(initialType);
  const [accountId, setAccountId] = useState(state.accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(state.accounts[1]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(
    initialType === 'credit' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
  );
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => toLocalDateTimeInput(new Date()));

  // Extra fields when Income category === 'I Owe'
  const [selectedOweId, setSelectedOweId] = useState<string>(NEW_PERSON_VALUE);
  const [oweName, setOweName] = useState('');
  const [refundTime, setRefundTime] = useState(() => defaultRefundDateTime());
  const [addRefundReminder, setAddRefundReminder] = useState(true);

  // Extra field when Expense category === 'Owe Repay'
  const [selectedRepayId, setSelectedRepayId] = useState<string>('');

  // Extra fields when Expense category === 'Purchase'
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string>(NEW_PURCHASE_VALUE);
  const [newPurchaseName, setNewPurchaseName] = useState('');
  const [newPurchasePriority, setNewPurchasePriority] = useState<PurchasePriority>('need');
  const [removeBoughtFromList, setRemoveBoughtFromList] = useState(true);
  const [saveNewToPurchaseList, setSaveNewToPurchaseList] = useState(true);

  // Quick inline budget setter if category has no budget yet
  const [settingQuickBudget, setSettingQuickBudget] = useState(false);
  const [quickBudgetInput, setQuickBudgetInput] = useState('');

  const allIncomeCategories = useMemo(
    () => Array.from(new Set([...INCOME_CATEGORIES, ...state.customIncomeCategories])),
    [state.customIncomeCategories]
  );

  const allExpenseCategories = useMemo(
    () => Array.from(new Set([...EXPENSE_CATEGORIES, ...state.customExpenseCategories])),
    [state.customExpenseCategories]
  );

  const existingOweEntries = useMemo(
    () => state.debits.filter((d) => d.direction === 'i_owe'),
    [state.debits]
  );

  const pendingPayableOwes = useMemo(
    () =>
      state.debits.filter(
        (d) => !d.settled && (d.direction === 'i_owe' || d.direction === 'recurring_emi')
      ),
    [state.debits]
  );

  const selectedExistingOwe = useMemo(
    () => existingOweEntries.find((d) => d.id === selectedOweId) ?? null,
    [existingOweEntries, selectedOweId]
  );

  const selectedRepayOwe = useMemo(
    () => pendingPayableOwes.find((d) => d.id === selectedRepayId) ?? null,
    [pendingPayableOwes, selectedRepayId]
  );

  const pendingPurchaseItems = useMemo(
    () => state.purchaseList.filter((p) => !p.purchased),
    [state.purchaseList]
  );

  const selectedPurchaseItem = useMemo(
    () => pendingPurchaseItems.find((p) => p.id === selectedPurchaseId) ?? null,
    [pendingPurchaseItems, selectedPurchaseId]
  );

  const activeCategoryBudget = useMemo(() => {
    if (type !== 'debit' || addingCategory) return null;
    const budget = state.budgets.find(
      (b) => b.category.toLowerCase() === category.toLowerCase()
    );
    if (!budget) return null;
    const spent = state.transactions
      .filter(
        (tx) =>
          tx.type === 'debit' &&
          tx.category.toLowerCase() === category.toLowerCase()
      )
      .reduce((sum, tx) => sum + tx.amount, 0);
    return { budget, spent };
  }, [type, addingCategory, state.budgets, state.transactions, category]);

  useEffect(() => {
    if (open) {
      setType(initialType);
      setCategory(
        initialType === 'credit' ? allIncomeCategories[0] : allExpenseCategories[0]
      );
      setAddingCategory(false);
      setNewCategoryName('');
      const firstId =
        state.accounts.find((a) => a.selected)?.id ?? state.accounts[0]?.id ?? '';
      const secondId =
        state.accounts.find((a) => a.id !== firstId)?.id ?? '';
      setAccountId(firstId);
      setToAccountId(secondId);
      setDate(toLocalDateTimeInput(new Date()));
      setAmount('');
      setNote('');
      setSelectedOweId(NEW_PERSON_VALUE);
      setOweName('');
      setRefundTime(defaultRefundDateTime());
      setAddRefundReminder(true);
      setSelectedRepayId(pendingPayableOwes[0]?.id ?? '');
      setSelectedPurchaseId(pendingPurchaseItems[0]?.id ?? NEW_PURCHASE_VALUE);
      setNewPurchaseName('');
      setNewPurchasePriority('need');
      setRemoveBoughtFromList(true);
      setSaveNewToPurchaseList(true);
      setSettingQuickBudget(false);
      setQuickBudgetInput('');
    }
  }, [
    open,
    initialType,
    state.accounts,
    state.purchaseList,
    allIncomeCategories,
    allExpenseCategories,
    pendingPayableOwes,
  ]);

  const categories = type === 'credit' ? allIncomeCategories : allExpenseCategories;
  const isTransfer = type === 'transfer';
  const isIncomeOwe = type === 'credit' && category === 'I Owe';
  const isExpenseOweRepay = type === 'debit' && category === 'Owe Repay';
  const isExpensePurchase = type === 'debit' && category === 'Purchase';
  const sameAccountError = isTransfer && accountId !== '' && accountId === toAccountId;

  const numericAmount = Number(amount) || 0;

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    setAddingCategory(false);
    setNewCategoryName('');
    if (nextType === 'credit') setCategory(allIncomeCategories[0]);
    if (nextType === 'debit') setCategory(allExpenseCategories[0]);
    if (nextType === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      const other = state.accounts.find((a) => a.id !== accountId)?.id ?? '';
      setToAccountId(other);
    }
  };

  const handleCategoryChange = (val: string) => {
    setSettingQuickBudget(false);
    setQuickBudgetInput('');
    if (val === ADD_CATEGORY_VALUE) {
      setAddingCategory(true);
      return;
    }
    setAddingCategory(false);
    setCategory(val);
    if (type === 'debit' && val === 'Owe Repay') {
      const firstPending = pendingPayableOwes[0];
      if (firstPending) {
        setSelectedRepayId(firstPending.id);
        if (firstPending.accountId && state.accounts.some((a) => a.id === firstPending.accountId)) {
          setAccountId(firstPending.accountId);
        }
      }
    }
    if (type === 'debit' && val === 'Purchase') {
      const firstPurchase = pendingPurchaseItems[0];
      if (firstPurchase) {
        setSelectedPurchaseId(firstPurchase.id);
        if (!amount) {
          setAmount(String(firstPurchase.estimatedBudget));
        }
      } else {
        setSelectedPurchaseId(NEW_PURCHASE_VALUE);
      }
    }
  };

  const handleConfirmNewCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    addCustomCategory(type === 'credit' ? 'income' : 'expense', trimmed);
    setCategory(trimmed);
    setNewCategoryName('');
    setAddingCategory(false);
  };

  const handleSaveQuickBudget = () => {
    const limitVal = Number(quickBudgetInput);
    if (!limitVal || limitVal <= 0) return;
    addBudget({
      category,
      limit: limitVal,
      period: 'monthly',
      accent: 'sky',
    });
    setSettingQuickBudget(false);
    setQuickBudgetInput('');
  };

  const handleSelectExistingOwe = (nextId: string) => {
    setSelectedOweId(nextId);
    const match = existingOweEntries.find((d) => d.id === nextId);
    if (match) {
      setOweName(match.party);
      if (match.dueDate) {
        const timePart = refundTime.includes('T') ? refundTime.split('T')[1] : '12:00';
        setRefundTime(`${match.dueDate}T${timePart}`);
      }
      if (match.accountId && state.accounts.some((a) => a.id === match.accountId)) {
        setAccountId(match.accountId);
      }
    } else {
      setOweName('');
      setRefundTime(defaultRefundDateTime());
    }
  };

  const handleSelectRepayOwe = (nextId: string) => {
    setSelectedRepayId(nextId);
    const match = pendingPayableOwes.find((d) => d.id === nextId);
    if (match?.accountId && state.accounts.some((a) => a.id === match.accountId)) {
      setAccountId(match.accountId);
    }
  };

  const handleSelectPurchaseItem = (nextId: string) => {
    setSelectedPurchaseId(nextId);
    const match = pendingPurchaseItems.find((p) => p.id === nextId);
    if (match) {
      setAmount(String(match.estimatedBudget));
    }
  };

  const swapAccounts = () => {
    setAccountId(toAccountId);
    setToAccountId(accountId);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountId || !numericAmount || numericAmount <= 0) return;

    let finalCategory = category;
    if (addingCategory && newCategoryName.trim()) {
      const trimmed = newCategoryName.trim();
      addCustomCategory(type === 'credit' ? 'income' : 'expense', trimmed);
      finalCategory = trimmed;
    }

    if (isTransfer) {
      if (!toAccountId || accountId === toAccountId) return;
      addTransaction({
        accountId,
        toAccountId,
        type: 'transfer',
        amount: numericAmount,
        category: 'Self Transfer',
        note: note.trim() || 'Self Transfer',
        date: new Date(date).toISOString(),
      });
      onClose();
      return;
    }

    // Expense -> Owe Repay
    if (type === 'debit' && finalCategory === 'Owe Repay' && selectedRepayOwe) {
      const customNote = note.trim()
        ? `Owe Repay · ${selectedRepayOwe.party} (${note.trim()})`
        : `Owe Repay · ${selectedRepayOwe.party}`;
      recordDebitPayment(selectedRepayOwe.id, numericAmount, accountId, {
        category: 'Owe Repay',
        note: customNote,
        date: new Date(date).toISOString(),
      });
      onClose();
      return;
    }

    // Expense -> Purchase (from existing Purchase List or add new Purchase List item)
    if (type === 'debit' && finalCategory === 'Purchase') {
      if (selectedPurchaseItem) {
        const txNote = note.trim()
          ? `${selectedPurchaseItem.name} · ${note.trim()}`
          : `${selectedPurchaseItem.name} (${selectedPurchaseItem.priority === 'need' ? 'Need' : 'Want'})`;

        addTransaction({
          accountId,
          type: 'debit',
          amount: numericAmount,
          category: 'Purchase',
          note: txNote,
          date: new Date(date).toISOString(),
        });

        if (removeBoughtFromList) {
          markPurchaseBought(
            selectedPurchaseItem.id,
            numericAmount,
            accountId,
            new Date(date).toISOString()
          );
        }
        onClose();
        return;
      }

      const itemTitle = newPurchaseName.trim();
      if (!itemTitle) return;

      const txNote = note.trim()
        ? `${itemTitle} · ${note.trim()}`
        : `${itemTitle} (${newPurchasePriority === 'need' ? 'Need' : 'Want'})`;

      addTransaction({
        accountId,
        type: 'debit',
        amount: numericAmount,
        category: 'Purchase',
        note: txNote,
        date: new Date(date).toISOString(),
      });

      if (saveNewToPurchaseList) {
        addPurchaseItem({
          name: itemTitle,
          priority: newPurchasePriority,
          estimatedBudget: numericAmount,
          inCart: false,
          purchased: true,
          actualSpent: numericAmount,
          purchasedAt: new Date(date).toISOString(),
          accountId,
        });
      }

      onClose();
      return;
    }

    // Income -> I Owe
    if (type === 'credit' && finalCategory === 'I Owe') {
      const personName = selectedExistingOwe
        ? selectedExistingOwe.party
        : oweName.trim();
      if (!personName) return;

      const refundDateOnly = refundTime
        ? refundTime.slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      const refundDisplay = refundTime
        ? new Date(refundTime).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          })
        : refundDateOnly;

      const matchedDebit =
        selectedExistingOwe ??
        existingOweEntries.find(
          (d) => d.party.trim().toLowerCase() === personName.toLowerCase()
        ) ??
        null;

      const txNote = note.trim()
        ? `I Owe ${personName} · ${note.trim()} (Refund: ${refundDisplay})`
        : `I Owe ${personName} (Refund: ${refundDisplay})`;

      addTransaction({
        accountId,
        type: 'credit',
        amount: numericAmount,
        category: 'I Owe',
        note: txNote,
        date: new Date(date).toISOString(),
      });

      if (matchedDebit) {
        addToExistingDebit(matchedDebit.id, numericAmount, {
          dueDate: refundDateOnly,
          accountId,
        });
      } else {
        addDebitEntry({
          title: note.trim() || `Refund to ${personName}`,
          party: personName,
          direction: 'i_owe',
          amount: numericAmount,
          paidAmount: 0,
          dueDate: refundDateOnly,
          settled: false,
          accountId,
        });
      }

      if (addRefundReminder) {
        const nextTotal = matchedDebit
          ? matchedDebit.amount - matchedDebit.paidAmount + numericAmount
          : numericAmount;
        addReminder({
          title: `Refund to ${personName}${note.trim() ? ` (${note.trim()})` : ''}`,
          amount: nextTotal,
          dueDate: refundDateOnly,
          frequency: 'once',
          completed: false,
        });
      }

      onClose();
      return;
    }

    addTransaction({
      accountId,
      type,
      amount: numericAmount,
      category: finalCategory,
      note: note.trim() || finalCategory,
      date: new Date(date).toISOString(),
    });
    onClose();
  };

  const modalTitle =
    type === 'credit'
      ? 'Add Income (+)'
      : type === 'debit'
        ? 'Add Expense (-)'
        : 'Self Transfer';

  const existingRemaining = selectedExistingOwe
    ? Math.max(0, selectedExistingOwe.amount - selectedExistingOwe.paidAmount)
    : 0;

  const repayRemaining = selectedRepayOwe
    ? Math.max(0, selectedRepayOwe.amount - selectedRepayOwe.paidAmount)
    : 0;
  const repayAfter = Math.max(0, repayRemaining - numericAmount);

  return (
    <ModalSheet open={open} title={modalTitle} onClose={onClose}>
      <div className="segmented-bar" style={{ marginBottom: 12 }}>
        <button
          type="button"
          className={`segmented-btn ${type === 'credit' ? 'active' : ''}`}
          onClick={() => handleTypeSwitch('credit')}
        >
          Income +
        </button>
        <button
          type="button"
          className={`segmented-btn ${type === 'debit' ? 'active' : ''}`}
          onClick={() => handleTypeSwitch('debit')}
        >
          Expense -
        </button>
        <button
          type="button"
          className={`segmented-btn ${type === 'transfer' ? 'active' : ''}`}
          onClick={() => handleTypeSwitch('transfer')}
        >
          Self Transfer
        </button>
      </div>

      {state.accounts.length === 0 ? (
        <div className="empty-state">
          Please add an account first before logging a transaction.
        </div>
      ) : isTransfer && state.accounts.length < 2 ? (
        <div className="empty-state">
          Add at least 2 accounts to make a self transfer between accounts.
        </div>
      ) : (
        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="tx-amount">
              Amount (₹)
            </label>
            <input
              id="tx-amount"
              className="glass-input tabular-nums"
              style={{ fontSize: '1.15rem', fontWeight: 700 }}
              type="number"
              min="0.01"
              step="any"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
            />
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
              {QUICK_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="filter-chip"
                  onClick={() =>
                    setAmount(String((Number(amount) || 0) + preset))
                  }
                >
                  +₹{preset.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          </div>

          {isTransfer ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto 1fr',
                gap: 6,
                alignItems: 'end',
              }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="tx-from">
                  From Account
                </label>
                <select
                  id="tx-from"
                  className="glass-select"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  required
                >
                  {state.accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="btn-icon-soft"
                style={{ width: 34, height: 36 }}
                title="Swap accounts"
                aria-label="Swap accounts"
                onClick={swapAccounts}
              >
                <ArrowLeftRight size={14} />
              </button>

              <div className="field-group">
                <label className="field-label" htmlFor="tx-to">
                  To Account
                </label>
                <select
                  id="tx-to"
                  className="glass-select"
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  required
                >
                  {state.accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="form-row-2">
              <div className="field-group">
                <label className="field-label" htmlFor="tx-account">
                  Account
                </label>
                <select
                  id="tx-account"
                  className="glass-select"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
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
                <label className="field-label" htmlFor="tx-category">
                  Category
                </label>
                <select
                  id="tx-category"
                  className="glass-select"
                  value={addingCategory ? ADD_CATEGORY_VALUE : category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value={ADD_CATEGORY_VALUE}>+ Add New Category</option>
                </select>
              </div>
            </div>
          )}

          {/* Live Category Budget Limit Indicator for Expense */}
          {type === 'debit' && !addingCategory && (
            activeCategoryBudget ? (() => {
              const { budget, spent } = activeCategoryBudget;
              const projected = spent + numericAmount;
              const remainingAfter = budget.limit - projected;
              const pct =
                budget.limit > 0
                  ? Math.min(100, Math.round((projected / budget.limit) * 100))
                  : 0;
              const ratio = budget.limit > 0 ? projected / budget.limit : 0;
              const status = ratio > 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'good';

              return (
                <div
                  className={`glass-card ${
                    status === 'over'
                      ? 'tint-rose'
                      : status === 'warn'
                        ? 'tint-amber'
                        : 'tint-mint'
                  }`}
                  style={{
                    padding: '8px 11px',
                    borderRadius: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 5,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      fontSize: '0.73rem',
                    }}
                  >
                    <span style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                      {budget.category} Budget{' '}
                      <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>
                        ({budget.period})
                      </span>
                    </span>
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
                        ? 'Over Limit'
                        : status === 'warn'
                          ? 'Near Limit'
                          : 'Within Budget'}
                    </span>
                  </div>

                  <div
                    className="tabular-nums"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.73rem',
                      color: 'var(--ink-secondary)',
                      fontWeight: 600,
                    }}
                  >
                    <span>
                      {numericAmount > 0 ? 'After this: ' : 'Spent: '}
                      <strong>{formatINR(projected)}</strong> / {formatINR(budget.limit)}
                    </span>
                    <span
                      style={{
                        color: remainingAfter < 0 ? 'var(--debit)' : 'var(--credit)',
                        fontWeight: 700,
                      }}
                    >
                      {remainingAfter >= 0
                        ? `${formatINR(remainingAfter)} left`
                        : `${formatINR(Math.abs(remainingAfter))} over`}
                    </span>
                  </div>

                  <div className="progress-track" style={{ height: 5 }}>
                    <div
                      className={`progress-fill ${status}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })() : (
              <div
                style={{
                  padding: '6px 10px',
                  borderRadius: 11,
                  background: 'rgba(15, 23, 42, 0.035)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                {settingQuickBudget ? (
                  <>
                    <input
                      className="glass-input tabular-nums"
                      style={{ padding: '5px 8px', fontSize: '0.76rem', flex: 1 }}
                      type="number"
                      min="1"
                      placeholder={`Monthly limit for ${category} (₹)`}
                      value={quickBudgetInput}
                      onChange={(e) => setQuickBudgetInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveQuickBudget();
                        }
                      }}
                      autoFocus
                    />
                    <button
                      type="button"
                      className="btn-primary-glass"
                      style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                      onClick={handleSaveQuickBudget}
                    >
                      Save
                    </button>
                  </>
                ) : (
                  <>
                    <span className="section-meta">
                      No budget limit set for <strong>{category}</strong>
                    </span>
                    <button
                      type="button"
                      className="filter-chip"
                      onClick={() => setSettingQuickBudget(true)}
                    >
                      + Set Limit
                    </button>
                  </>
                )}
              </div>
            )
          )}

          {/* Inline Add New Category Box */}
          {!isTransfer && addingCategory && (
            <div
              className="glass-card tint-sky"
              style={{
                padding: '9px 10px',
                borderRadius: 12,
                display: 'flex',
                gap: 6,
                alignItems: 'center',
              }}
            >
              <input
                className="glass-input"
                placeholder={`New ${type === 'credit' ? 'income' : 'expense'} category...`}
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleConfirmNewCategory();
                  }
                }}
                autoFocus
              />
              <button
                type="button"
                className="btn-primary-glass"
                style={{ flexShrink: 0, padding: '8px 12px' }}
                onClick={handleConfirmNewCategory}
              >
                <Plus size={13} />
                Add
              </button>
            </div>
          )}

          {/* Expense -> Purchase: Pick existing Purchase List item or Add new */}
          {isExpensePurchase && !addingCategory && (
            <div
              className="glass-card tint-lavender"
              style={{
                padding: '10px 11px',
                borderRadius: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div className="field-group">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <label
                    className="field-label"
                    htmlFor="purchase-item-select"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <ShoppingCart size={12} />
                    Purchase List
                  </label>
                  {selectedPurchaseItem && (
                    <button
                      type="button"
                      className="filter-chip"
                      onClick={() =>
                        setAmount(String(selectedPurchaseItem.estimatedBudget))
                      }
                    >
                      Use Est. ({formatINR(selectedPurchaseItem.estimatedBudget)})
                    </button>
                  )}
                </div>

                <select
                  id="purchase-item-select"
                  className="glass-select"
                  value={selectedPurchaseId}
                  onChange={(e) => handleSelectPurchaseItem(e.target.value)}
                >
                  {pendingPurchaseItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.priority === 'need' ? 'Need' : 'Want'} (Est.{' '}
                      {formatINR(item.estimatedBudget)})
                    </option>
                  ))}
                  <option value={NEW_PURCHASE_VALUE}>+ Add New Purchase Item</option>
                </select>
              </div>

              {selectedPurchaseId === NEW_PURCHASE_VALUE ? (
                <>
                  <div className="form-row-2">
                    <div className="field-group">
                      <label className="field-label" htmlFor="new-pur-name">
                        New Item Name
                      </label>
                      <input
                        id="new-pur-name"
                        className="glass-input"
                        placeholder="e.g. Backpack, Watch"
                        value={newPurchaseName}
                        onChange={(e) => setNewPurchaseName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="field-group">
                      <span className="field-label">Need or Want</span>
                      <div className="segmented-bar" style={{ marginBottom: 0 }}>
                        <button
                          type="button"
                          className={`segmented-btn ${
                            newPurchasePriority === 'need' ? 'active' : ''
                          }`}
                          onClick={() => setNewPurchasePriority('need')}
                        >
                          Need
                        </button>
                        <button
                          type="button"
                          className={`segmented-btn ${
                            newPurchasePriority === 'want' ? 'active' : ''
                          }`}
                          onClick={() => setNewPurchasePriority('want')}
                        >
                          Want
                        </button>
                      </div>
                    </div>
                  </div>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      fontSize: '0.73rem',
                      fontWeight: 600,
                      color: 'var(--ink-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={saveNewToPurchaseList}
                      onChange={(e) => setSaveNewToPurchaseList(e.target.checked)}
                    />
                    Also add to Purchase List
                  </label>
                </>
              ) : (
                selectedPurchaseItem && (
                  <>
                    <div
                      className="tabular-nums"
                      style={{
                        padding: '6px 9px',
                        borderRadius: 10,
                        background: 'rgba(255, 255, 255, 0.74)',
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        color: 'var(--ink-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                      }}
                    >
                      <span>
                        Est. {formatINR(selectedPurchaseItem.estimatedBudget)}
                      </span>
                      {numericAmount > 0 && (
                        <span
                          style={{
                            color:
                              numericAmount <= selectedPurchaseItem.estimatedBudget
                                ? 'var(--credit)'
                                : 'var(--debit)',
                            fontWeight: 700,
                          }}
                        >
                          {numericAmount <= selectedPurchaseItem.estimatedBudget
                            ? `Saved ${formatINR(
                                selectedPurchaseItem.estimatedBudget - numericAmount
                              )}`
                            : `+${formatINR(
                                numericAmount - selectedPurchaseItem.estimatedBudget
                              )} over est.`}
                        </span>
                      )}
                    </div>

                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        fontSize: '0.73rem',
                        fontWeight: 600,
                        color: 'var(--ink-secondary)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={removeBoughtFromList}
                        onChange={(e) => setRemoveBoughtFromList(e.target.checked)}
                      />
                      Mark as Purchased &amp; record Saved amount in Purchase List
                    </label>
                  </>
                )
              )}
            </div>
          )}

          {/* Expense -> Owe Repay */}
          {isExpenseOweRepay && !addingCategory && (
            <div
              className="glass-card tint-rose"
              style={{
                padding: '10px 11px',
                borderRadius: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {pendingPayableOwes.length === 0 ? (
                <span className="section-meta">
                  No pending &ldquo;I Owe&rdquo; entries left to repay. You can still log a manual repayment below.
                </span>
              ) : (
                <>
                  <div className="field-group">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <label className="field-label" htmlFor="repay-person-select">
                        Repay To (Who I Owe)
                      </label>
                      {selectedRepayOwe && (
                        <button
                          type="button"
                          className="filter-chip"
                          onClick={() => setAmount(String(repayRemaining))}
                        >
                          Fill Full ({formatINR(repayRemaining)})
                        </button>
                      )}
                    </div>
                    <select
                      id="repay-person-select"
                      className="glass-select"
                      value={selectedRepayId}
                      onChange={(e) => handleSelectRepayOwe(e.target.value)}
                    >
                      {pendingPayableOwes.map((entry) => {
                        const rem = Math.max(0, entry.amount - entry.paidAmount);
                        return (
                          <option key={entry.id} value={entry.id}>
                            {entry.party} · {entry.title} ({formatINR(rem)} owed)
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {selectedRepayOwe && (
                    <div
                      className="tabular-nums"
                      style={{
                        padding: '6px 9px',
                        borderRadius: 10,
                        background: 'rgba(255, 255, 255, 0.76)',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: 'var(--ink-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                      }}
                    >
                      <span>{selectedRepayOwe.party} balance:</span>
                      <span
                        style={{
                          color: repayAfter === 0 ? 'var(--credit)' : 'var(--debit)',
                          fontWeight: 700,
                        }}
                      >
                        {formatINR(repayRemaining)} − {formatINR(numericAmount)} ={' '}
                        {repayAfter === 0 ? '₹0 (Settled)' : `${formatINR(repayAfter)} left`}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Income -> I Owe */}
          {isIncomeOwe && !addingCategory && (
            <div
              className="glass-card tint-peach"
              style={{
                padding: '10px 11px',
                borderRadius: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div className="form-row-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="owe-person-select">
                    Name (Owed To)
                  </label>
                  <select
                    id="owe-person-select"
                    className="glass-select"
                    value={selectedOweId}
                    onChange={(e) => handleSelectExistingOwe(e.target.value)}
                  >
                    <option value={NEW_PERSON_VALUE}>+ Add New Person</option>
                    {existingOweEntries.map((entry) => {
                      const rem = Math.max(0, entry.amount - entry.paidAmount);
                      return (
                        <option key={entry.id} value={entry.id}>
                          {entry.party} ({formatINR(rem)} owed)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="owe-refund-time">
                    Refund Time
                  </label>
                  <input
                    id="owe-refund-time"
                    className="glass-input"
                    type="datetime-local"
                    value={refundTime}
                    onChange={(e) => setRefundTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              {selectedOweId === NEW_PERSON_VALUE ? (
                <div className="field-group">
                  <label className="field-label" htmlFor="owe-person-name">
                    New Person Name
                  </label>
                  <input
                    id="owe-person-name"
                    className="glass-input"
                    placeholder="e.g. Hisham, Rahul"
                    value={oweName}
                    onChange={(e) => setOweName(e.target.value)}
                    required
                  />
                </div>
              ) : (
                selectedExistingOwe && (
                  <div
                    className="tabular-nums"
                    style={{
                      padding: '6px 9px',
                      borderRadius: 10,
                      background: 'rgba(255, 255, 255, 0.72)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: 'var(--ink-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                    }}
                  >
                    <span>Adding to {selectedExistingOwe.party}:</span>
                    <span style={{ color: 'var(--debit)', fontWeight: 700 }}>
                      {formatINR(existingRemaining)} + {formatINR(numericAmount)} ={' '}
                      {formatINR(existingRemaining + numericAmount)}
                    </span>
                  </div>
                )
              )}

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontSize: '0.73rem',
                  fontWeight: 600,
                  color: 'var(--ink-secondary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={addRefundReminder}
                  onChange={(e) => setAddRefundReminder(e.target.checked)}
                />
                {selectedExistingOwe
                  ? `Update ${selectedExistingOwe.party}'s owed total & set Refund Reminder`
                  : 'Auto-add to Debits (I Owe) & set Refund Reminder'}
              </label>
            </div>
          )}

          {sameAccountError && (
            <span style={{ fontSize: '0.74rem', color: 'var(--debit)', fontWeight: 600 }}>
              Please choose two different accounts for a self transfer.
            </span>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="tx-note">
              Description / Note
            </label>
            <input
              id="tx-note"
              className="glass-input"
              placeholder={
                isExpensePurchase
                  ? 'e.g. Bought from store, Online order'
                  : isExpenseOweRepay
                    ? 'e.g. Returned cash, Partial UPI repayment'
                    : isIncomeOwe
                      ? 'e.g. Short-term loan, Ticket split'
                      : type === 'credit'
                        ? 'e.g. Client payment, Monthly salary'
                        : type === 'debit'
                          ? 'e.g. Lunch, Metro recharge'
                          : 'e.g. UPI wallet top-up, Bank to Cash'
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="tx-date">
              Date &amp; Time
            </label>
            <input
              id="tx-date"
              className="glass-input"
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={sameAccountError}
            className={
              type === 'credit'
                ? 'btn-income'
                : type === 'debit'
                  ? 'btn-expense'
                  : 'btn-transfer'
            }
            style={{
              width: '100%',
              padding: '11px 14px',
              opacity: sameAccountError ? 0.55 : 1,
            }}
          >
            {isExpensePurchase
              ? selectedPurchaseItem
                ? `Buy "${selectedPurchaseItem.name}" & Save Expense`
                : 'Add Purchase & Save Expense'
              : isExpenseOweRepay && selectedRepayOwe
                ? `Repay ${selectedRepayOwe.party} & Save Expense`
                : isIncomeOwe
                  ? selectedExistingOwe
                    ? `Add to ${selectedExistingOwe.party} & Save Income`
                    : 'Save Income & Record I Owe'
                  : type === 'credit'
                    ? 'Save Income +'
                    : type === 'debit'
                      ? 'Save Expense -'
                      : 'Complete Self Transfer'}
          </button>
        </form>
      )}
    </ModalSheet>
  );
}
