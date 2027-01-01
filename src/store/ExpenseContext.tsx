import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  Account,
  AppState,
  BudgetItem,
  DebitEntry,
  NoteItem,
  PurchaseItem,
  ReminderItem,
  SavingsGoal,
  Transaction,
} from '../types';
import { INITIAL_STATE } from '../data/seedData';
import { uid } from '../utils/format';

const STORAGE_KEY = 'daily_expense_tracker_v1';

export interface AccountSummary {
  account: Account;
  credited: number;
  debited: number;
  balance: number;
  transactionCount: number;
}

interface ExpenseContextValue {
  state: AppState;
  accountSummaries: AccountSummary[];
  selectedSummaries: AccountSummary[];
  totalSelectedBalance: number;
  totalSelectedCredited: number;
  totalSelectedDebited: number;
  toggleHideNumbers: () => void;
  toggleAccountSelected: (accountId: string) => void;
  selectAllAccounts: (selected: boolean) => void;
  addAccount: (account: Omit<Account, 'id'>) => void;
  deleteAccount: (accountId: string) => void;
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  deleteTransaction: (txId: string) => void;
  addBudget: (budget: Omit<BudgetItem, 'id'>) => void;
  updateBudgetLimit: (id: string, limit: number) => void;
  deleteBudget: (id: string) => void;
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  contributeSavings: (id: string, delta: number) => void;
  deleteSavingsGoal: (id: string) => void;
  addDebitEntry: (entry: Omit<DebitEntry, 'id'>) => void;
  addToExistingDebit: (
    id: string,
    addedAmount: number,
    options?: { dueDate?: string; accountId?: string }
  ) => void;
  updateDebitAccount: (id: string, accountId: string) => void;
  toggleDebitSettled: (id: string, accountId?: string) => void;
  recordDebitPayment: (
    id: string,
    payment: number,
    accountId?: string,
    options?: { category?: string; note?: string; date?: string }
  ) => void;
  deleteDebitEntry: (id: string) => void;
  addCustomCategory: (kind: 'expense' | 'income', name: string) => void;
  addPurchaseItem: (item: Omit<PurchaseItem, 'id'>) => void;
  togglePurchaseInCart: (id: string) => void;
  togglePurchasePriority: (id: string) => void;
  setAllPurchaseInCart: (inCart: boolean) => void;
  markPurchaseBought: (
    id: string,
    actualSpent: number,
    accountId?: string,
    date?: string
  ) => void;
  deletePurchaseItem: (id: string) => void;
  addReminder: (reminder: Omit<ReminderItem, 'id'>) => void;
  toggleReminder: (id: string) => void;
  deleteReminder: (id: string) => void;
  addNote: (note: Omit<NoteItem, 'id' | 'updatedAt'>) => void;
  togglePinNote: (id: string) => void;
  deleteNote: (id: string) => void;
  resetDemoData: () => void;
}

const ExpenseContext = createContext<ExpenseContextValue | null>(null);

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : INITIAL_STATE.accounts,
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions
        : INITIAL_STATE.transactions,
      budgets: Array.isArray(parsed.budgets) ? parsed.budgets : INITIAL_STATE.budgets,
      savings: Array.isArray(parsed.savings) ? parsed.savings : INITIAL_STATE.savings,
      debits: Array.isArray(parsed.debits) ? parsed.debits : INITIAL_STATE.debits,
      purchaseList: Array.isArray(parsed.purchaseList)
        ? parsed.purchaseList
        : INITIAL_STATE.purchaseList,
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : INITIAL_STATE.reminders,
      notes: Array.isArray(parsed.notes) ? parsed.notes : INITIAL_STATE.notes,
      customExpenseCategories: Array.isArray(parsed.customExpenseCategories)
        ? parsed.customExpenseCategories
        : [],
      customIncomeCategories: Array.isArray(parsed.customIncomeCategories)
        ? parsed.customIncomeCategories
        : [],
      hideNumbers: typeof parsed.hideNumbers === 'boolean' ? parsed.hideNumbers : false,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function ExpenseProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const accountSummaries = useMemo<AccountSummary[]>(() => {
    return state.accounts.map((account) => {
      let txCredited = 0;
      let txDebited = 0;
      let transactionCount = 0;

      for (const tx of state.transactions) {
        if (tx.type === 'transfer') {
          if (tx.accountId === account.id) {
            transactionCount += 1;
            txDebited += tx.amount;
          }
          if (tx.toAccountId === account.id) {
            transactionCount += 1;
            txCredited += tx.amount;
          }
        } else if (tx.accountId === account.id) {
          transactionCount += 1;
          if (tx.type === 'credit') {
            txCredited += tx.amount;
          } else {
            txDebited += tx.amount;
          }
        }
      }

      const credited = account.openingBalance + txCredited;
      const debited = txDebited;
      const balance = credited - debited;

      return {
        account,
        credited,
        debited,
        balance,
        transactionCount,
      };
    });
  }, [state.accounts, state.transactions]);

  const selectedSummaries = useMemo(
    () => accountSummaries.filter((item) => item.account.selected),
    [accountSummaries]
  );

  const totalSelectedBalance = useMemo(
    () => selectedSummaries.reduce((sum, item) => sum + item.balance, 0),
    [selectedSummaries]
  );

  const totalSelectedCredited = useMemo(
    () => selectedSummaries.reduce((sum, item) => sum + item.credited, 0),
    [selectedSummaries]
  );

  const totalSelectedDebited = useMemo(
    () => selectedSummaries.reduce((sum, item) => sum + item.debited, 0),
    [selectedSummaries]
  );

  const value: ExpenseContextValue = {
    state,
    accountSummaries,
    selectedSummaries,
    totalSelectedBalance,
    totalSelectedCredited,
    totalSelectedDebited,

    toggleHideNumbers: () =>
      setState((prev) => ({ ...prev, hideNumbers: !prev.hideNumbers })),

    toggleAccountSelected: (accountId) =>
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) =>
          acc.id === accountId ? { ...acc, selected: !acc.selected } : acc
        ),
      })),

    selectAllAccounts: (selected) =>
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) => ({ ...acc, selected })),
      })),

    addAccount: (account) =>
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, { ...account, id: uid('acc') }],
      })),

    deleteAccount: (accountId) =>
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((acc) => acc.id !== accountId),
        transactions: prev.transactions.filter(
          (tx) => tx.accountId !== accountId && tx.toAccountId !== accountId
        ),
        debits: prev.debits.map((d) =>
          d.accountId === accountId ? { ...d, accountId: undefined } : d
        ),
      })),

    addTransaction: (tx) =>
      setState((prev) => ({
        ...prev,
        transactions: [{ ...tx, id: uid('tx') }, ...prev.transactions],
      })),

    deleteTransaction: (txId) =>
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((tx) => tx.id !== txId),
      })),

    addBudget: (budget) =>
      setState((prev) => ({
        ...prev,
        budgets: [...prev.budgets, { ...budget, id: uid('bud') }],
      })),

    updateBudgetLimit: (id, limit) =>
      setState((prev) => ({
        ...prev,
        budgets: prev.budgets.map((b) => (b.id === id ? { ...b, limit } : b)),
      })),

    deleteBudget: (id) =>
      setState((prev) => ({
        ...prev,
        budgets: prev.budgets.filter((b) => b.id !== id),
      })),

    addSavingsGoal: (goal) =>
      setState((prev) => ({
        ...prev,
        savings: [...prev.savings, { ...goal, id: uid('sav') }],
      })),

    contributeSavings: (id, delta) =>
      setState((prev) => ({
        ...prev,
        savings: prev.savings.map((g) =>
          g.id === id
            ? { ...g, savedAmount: Math.max(0, g.savedAmount + delta) }
            : g
        ),
      })),

    deleteSavingsGoal: (id) =>
      setState((prev) => ({
        ...prev,
        savings: prev.savings.filter((g) => g.id !== id),
      })),

    addDebitEntry: (entry) =>
      setState((prev) => ({
        ...prev,
        debits: [{ ...entry, id: uid('deb') }, ...prev.debits],
      })),

    addToExistingDebit: (id, addedAmount, options) =>
      setState((prev) => ({
        ...prev,
        debits: prev.debits.map((d) => {
          if (d.id !== id) return d;
          const nextAmount = d.amount + Math.max(0, addedAmount);
          return {
            ...d,
            amount: nextAmount,
            settled: d.paidAmount >= nextAmount,
            dueDate: options?.dueDate || d.dueDate,
            accountId: options?.accountId || d.accountId,
          };
        }),
      })),

    updateDebitAccount: (id, accountId) =>
      setState((prev) => ({
        ...prev,
        debits: prev.debits.map((d) =>
          d.id === id ? { ...d, accountId } : d
        ),
      })),

    toggleDebitSettled: (id, overrideAccountId) =>
      setState((prev) => {
        const target = prev.debits.find((d) => d.id === id);
        if (!target) return prev;

        const nextSettled = !target.settled;
        const resolvedAccountId =
          overrideAccountId || target.accountId || prev.accounts[0]?.id;
        const remaining = Math.max(0, target.amount - target.paidAmount);

        const nextTransactions = [...prev.transactions];
        if (nextSettled && remaining > 0 && resolvedAccountId) {
          const isIncoming = target.direction === 'owed_to_me';
          nextTransactions.unshift({
            id: uid('tx'),
            accountId: resolvedAccountId,
            type: isIncoming ? 'credit' : 'debit',
            amount: remaining,
            category: isIncoming ? 'Refund' : 'EMI & Loans',
            note: `${isIncoming ? 'Received' : 'Paid'}: ${target.title} (${target.party})`,
            date: new Date().toISOString(),
          });
        }

        return {
          ...prev,
          transactions: nextTransactions,
          debits: prev.debits.map((d) =>
            d.id === id
              ? {
                  ...d,
                  accountId: resolvedAccountId ?? d.accountId,
                  settled: nextSettled,
                  paidAmount: nextSettled ? d.amount : 0,
                }
              : d
          ),
        };
      }),

    recordDebitPayment: (id, payment, overrideAccountId, options) =>
      setState((prev) => {
        const target = prev.debits.find((d) => d.id === id);
        if (!target || payment <= 0) return prev;

        const remaining = Math.max(0, target.amount - target.paidAmount);
        const applied = Math.min(remaining, payment);
        const txAmount = payment;

        const resolvedAccountId =
          overrideAccountId || target.accountId || prev.accounts[0]?.id;
        const nextTransactions = [...prev.transactions];

        if (resolvedAccountId) {
          const isIncoming = target.direction === 'owed_to_me';
          nextTransactions.unshift({
            id: uid('tx'),
            accountId: resolvedAccountId,
            type: isIncoming ? 'credit' : 'debit',
            amount: txAmount,
            category: options?.category || (isIncoming ? 'Refund' : 'Owe Repay'),
            note:
              options?.note ||
              `${isIncoming ? 'Received' : 'Repaid'}: ${target.party} (${target.title})`,
            date: options?.date || new Date().toISOString(),
          });
        }

        const nextPaid = target.paidAmount + applied;

        return {
          ...prev,
          transactions: nextTransactions,
          debits: prev.debits.map((d) =>
            d.id === id
              ? {
                  ...d,
                  accountId: resolvedAccountId ?? d.accountId,
                  paidAmount: nextPaid,
                  settled: nextPaid >= d.amount,
                }
              : d
          ),
        };
      }),

    addCustomCategory: (kind, name) =>
      setState((prev) => {
        const clean = name.trim();
        if (!clean) return prev;
        if (kind === 'expense') {
          if (
            prev.customExpenseCategories.some(
              (c) => c.toLowerCase() === clean.toLowerCase()
            )
          ) {
            return prev;
          }
          return {
            ...prev,
            customExpenseCategories: [...prev.customExpenseCategories, clean],
          };
        }
        if (
          prev.customIncomeCategories.some(
            (c) => c.toLowerCase() === clean.toLowerCase()
          )
        ) {
          return prev;
        }
        return {
          ...prev,
          customIncomeCategories: [...prev.customIncomeCategories, clean],
        };
      }),

    deleteDebitEntry: (id) =>
      setState((prev) => ({
        ...prev,
        debits: prev.debits.filter((d) => d.id !== id),
      })),

    addPurchaseItem: (item) =>
      setState((prev) => ({
        ...prev,
        purchaseList: [{ ...item, id: uid('pur') }, ...prev.purchaseList],
      })),

    togglePurchaseInCart: (id) =>
      setState((prev) => ({
        ...prev,
        purchaseList: prev.purchaseList.map((p) =>
          p.id === id ? { ...p, inCart: !p.inCart } : p
        ),
      })),

    togglePurchasePriority: (id) =>
      setState((prev) => ({
        ...prev,
        purchaseList: prev.purchaseList.map((p) =>
          p.id === id
            ? { ...p, priority: p.priority === 'need' ? 'want' : 'need' }
            : p
        ),
      })),

    setAllPurchaseInCart: (inCart) =>
      setState((prev) => ({
        ...prev,
        purchaseList: prev.purchaseList.map((p) =>
          p.purchased ? p : { ...p, inCart }
        ),
      })),

    markPurchaseBought: (id, actualSpent, accountId, date) =>
      setState((prev) => ({
        ...prev,
        purchaseList: prev.purchaseList.map((p) =>
          p.id === id
            ? {
                ...p,
                inCart: false,
                purchased: true,
                actualSpent,
                accountId,
                purchasedAt: date || new Date().toISOString(),
              }
            : p
        ),
      })),

    deletePurchaseItem: (id) =>
      setState((prev) => ({
        ...prev,
        purchaseList: prev.purchaseList.filter((p) => p.id !== id),
      })),

    addReminder: (reminder) =>
      setState((prev) => ({
        ...prev,
        reminders: [{ ...reminder, id: uid('rem') }, ...prev.reminders],
      })),

    toggleReminder: (id) =>
      setState((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === id ? { ...r, completed: !r.completed } : r
        ),
      })),

    deleteReminder: (id) =>
      setState((prev) => ({
        ...prev,
        reminders: prev.reminders.filter((r) => r.id !== id),
      })),

    addNote: (note) =>
      setState((prev) => ({
        ...prev,
        notes: [
          { ...note, id: uid('note'), updatedAt: new Date().toISOString() },
          ...prev.notes,
        ],
      })),

    togglePinNote: (id) =>
      setState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, pinned: !n.pinned } : n
        ),
      })),

    deleteNote: (id) =>
      setState((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      })),

    resetDemoData: () => setState(INITIAL_STATE),
  };

  return (
    <ExpenseContext.Provider value={value}>{children}</ExpenseContext.Provider>
  );
}

export function useExpense() {
  const ctx = useContext(ExpenseContext);
  if (!ctx) {
    throw new Error('useExpense must be used inside ExpenseProvider');
  }
  return ctx;
}
