import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from '@supabase/supabase-js';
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
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const STORAGE_KEY = 'tcash_data_v2';

export type SyncStatus = 'local' | 'loading' | 'syncing' | 'synced' | 'error';

export interface AccountSummary {
  account: Account;
  credited: number;
  debited: number;
  balance: number;
  transactionCount: number;
}

interface ExpenseContextValue {
  state: AppState;
  user: User | null;
  authLoading: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  signOut: () => Promise<void>;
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

function loadLocalState(): AppState {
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

async function seedCloudUser(userId: string, seed: AppState): Promise<void> {
  if (!supabase) return;

  const ops = [
    supabase.from('tcash_user_preferences').upsert({
      user_id: userId,
      hide_numbers: seed.hideNumbers,
      custom_expense_categories: seed.customExpenseCategories,
      custom_income_categories: seed.customIncomeCategories,
      seeded: true,
      updated_at: new Date().toISOString(),
    }),
    seed.accounts.length > 0
      ? supabase.from('tcash_accounts').upsert(
          seed.accounts.map((a) => ({
            id: a.id,
            user_id: userId,
            name: a.name,
            subtitle: a.subtitle ?? null,
            type: a.type,
            opening_balance: a.openingBalance,
            selected: a.selected,
            accent: a.accent,
          }))
        )
      : Promise.resolve({ error: null }),
    seed.transactions.length > 0
      ? supabase.from('tcash_transactions').upsert(
          seed.transactions.map((t) => ({
            id: t.id,
            user_id: userId,
            account_id: t.accountId,
            to_account_id: t.toAccountId ?? null,
            type: t.type,
            amount: t.amount,
            category: t.category,
            note: t.note,
            date: t.date,
          }))
        )
      : Promise.resolve({ error: null }),
    seed.budgets.length > 0
      ? supabase.from('tcash_budgets').upsert(
          seed.budgets.map((b) => ({
            id: b.id,
            user_id: userId,
            category: b.category,
            limit_amount: b.limit,
            period: b.period,
            accent: b.accent,
          }))
        )
      : Promise.resolve({ error: null }),
    seed.savings.length > 0
      ? supabase.from('tcash_savings_goals').upsert(
          seed.savings.map((g) => ({
            id: g.id,
            user_id: userId,
            title: g.title,
            target_amount: g.targetAmount,
            saved_amount: g.savedAmount,
            target_date: g.targetDate,
            accent: g.accent,
          }))
        )
      : Promise.resolve({ error: null }),
    seed.debits.length > 0
      ? supabase.from('tcash_debits').upsert(
          seed.debits.map((d) => ({
            id: d.id,
            user_id: userId,
            title: d.title,
            party: d.party,
            direction: d.direction,
            amount: d.amount,
            paid_amount: d.paidAmount,
            due_date: d.dueDate,
            settled: d.settled,
            account_id: d.accountId ?? null,
          }))
        )
      : Promise.resolve({ error: null }),
    seed.purchaseList.length > 0
      ? supabase.from('tcash_purchase_items').upsert(
          seed.purchaseList.map((p) => ({
            id: p.id,
            user_id: userId,
            name: p.name,
            priority: p.priority,
            estimated_budget: p.estimatedBudget,
            in_cart: p.inCart,
            purchased: Boolean(p.purchased),
            actual_spent: p.actualSpent ?? null,
            purchased_at: p.purchasedAt ?? null,
            account_id: p.accountId ?? null,
          }))
        )
      : Promise.resolve({ error: null }),
    seed.reminders.length > 0
      ? supabase.from('tcash_reminders').upsert(
          seed.reminders.map((r) => ({
            id: r.id,
            user_id: userId,
            title: r.title,
            amount: r.amount ?? null,
            due_date: r.dueDate,
            frequency: r.frequency,
            completed: r.completed,
          }))
        )
      : Promise.resolve({ error: null }),
    seed.notes.length > 0
      ? supabase.from('tcash_notes').upsert(
          seed.notes.map((n) => ({
            id: n.id,
            user_id: userId,
            title: n.title,
            content: n.content,
            pinned: n.pinned,
            tint: n.tint,
            updated_at: n.updatedAt,
          }))
        )
      : Promise.resolve({ error: null }),
  ];

  const results = await Promise.all(ops);
  const firstErr = results.find((r) => r.error)?.error;
  if (firstErr) throw firstErr;
}

async function fetchCloudState(userId: string): Promise<AppState> {
  if (!supabase) return INITIAL_STATE;

  const [
    prefsRes,
    accRes,
    txRes,
    budRes,
    savRes,
    debRes,
    purRes,
    remRes,
    noteRes,
  ] = await Promise.all([
    supabase
      .from('tcash_user_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('tcash_accounts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('tcash_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false }),
    supabase
      .from('tcash_budgets')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('tcash_savings_goals')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('tcash_debits')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('tcash_purchase_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('tcash_reminders')
      .select('*')
      .eq('user_id', userId)
      .order('due_date', { ascending: true }),
    supabase
      .from('tcash_notes')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false }),
  ]);

  const anyErr =
    prefsRes.error ||
    accRes.error ||
    txRes.error ||
    budRes.error ||
    savRes.error ||
    debRes.error ||
    purRes.error ||
    remRes.error ||
    noteRes.error;
  if (anyErr) throw anyErr;

  // Brand-new Supabase user -> initialize clean empty preferences row
  if (!prefsRes.data) {
    await seedCloudUser(userId, INITIAL_STATE);
    return INITIAL_STATE;
  }

  return {
    hideNumbers: Boolean(prefsRes.data.hide_numbers),
    customExpenseCategories: prefsRes.data.custom_expense_categories ?? [],
    customIncomeCategories: prefsRes.data.custom_income_categories ?? [],
    accounts: (accRes.data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      subtitle: r.subtitle ?? undefined,
      type: r.type,
      openingBalance: Number(r.opening_balance),
      selected: Boolean(r.selected),
      accent: r.accent,
    })),
    transactions: (txRes.data ?? []).map((r) => ({
      id: r.id,
      accountId: r.account_id,
      toAccountId: r.to_account_id ?? undefined,
      type: r.type,
      amount: Number(r.amount),
      category: r.category,
      note: r.note,
      date: r.date,
    })),
    budgets: (budRes.data ?? []).map((r) => ({
      id: r.id,
      category: r.category,
      limit: Number(r.limit_amount),
      period: r.period,
      accent: r.accent,
    })),
    savings: (savRes.data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      targetAmount: Number(r.target_amount),
      savedAmount: Number(r.saved_amount),
      targetDate: r.target_date,
      accent: r.accent,
    })),
    debits: (debRes.data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      party: r.party,
      direction: r.direction,
      amount: Number(r.amount),
      paidAmount: Number(r.paid_amount),
      dueDate: r.due_date,
      settled: Boolean(r.settled),
      accountId: r.account_id ?? undefined,
    })),
    purchaseList: (purRes.data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      priority: r.priority,
      estimatedBudget: Number(r.estimated_budget),
      inCart: Boolean(r.in_cart),
      purchased: Boolean(r.purchased),
      actualSpent: r.actual_spent != null ? Number(r.actual_spent) : undefined,
      purchasedAt: r.purchased_at ?? undefined,
      accountId: r.account_id ?? undefined,
    })),
    reminders: (remRes.data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      amount: r.amount != null ? Number(r.amount) : undefined,
      dueDate: r.due_date,
      frequency: r.frequency,
      completed: Boolean(r.completed),
    })),
    notes: (noteRes.data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      content: r.content,
      pinned: Boolean(r.pinned),
      tint: r.tint,
      updatedAt: r.updated_at,
    })),
  };
}

export function ExpenseProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(loadLocalState);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured ? 'loading' : 'local'
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const userRef = useRef<User | null>(null);
  userRef.current = user;

  // Listen to Supabase Auth session
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      setSyncStatus('local');
      return;
    }

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Load user's Supabase data on sign-in
  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;
    setSyncStatus('loading');
    setSyncError(null);

    fetchCloudState(user.id)
      .then((cloudState) => {
        if (cancelled) return;
        setState(cloudState);
        setSyncStatus('synced');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Failed to load Supabase data';
        setSyncError(msg);
        setSyncStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  // Mirror to localStorage for fast startup / offline mode
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  const runCloudOp = useCallback(
    (fn: (userId: string) => Promise<{ error: { message: string } | null }>) => {
      const uidVal = userRef.current?.id;
      if (!supabase || !uidVal) return;
      setSyncStatus('syncing');
      setSyncError(null);
      fn(uidVal)
        .then(({ error }) => {
          if (error) {
            setSyncError(error.message);
            setSyncStatus('error');
          } else {
            setSyncStatus('synced');
          }
        })
        .catch((err: unknown) => {
          setSyncError(err instanceof Error ? err.message : 'Sync failed');
          setSyncStatus('error');
        });
    },
    []
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setState(INITIAL_STATE);
  }, []);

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
    user,
    authLoading,
    syncStatus,
    syncError,
    signOut,
    accountSummaries,
    selectedSummaries,
    totalSelectedBalance,
    totalSelectedCredited,
    totalSelectedDebited,

    toggleHideNumbers: () => {
      const next = !state.hideNumbers;
      setState((prev) => ({ ...prev, hideNumbers: next }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_user_preferences').upsert({
          user_id: userId,
          hide_numbers: next,
          custom_expense_categories: state.customExpenseCategories,
          custom_income_categories: state.customIncomeCategories,
          seeded: true,
          updated_at: new Date().toISOString(),
        })
      );
    },

    toggleAccountSelected: (accountId) => {
      const curr = state.accounts.find((a) => a.id === accountId);
      const nextSelected = curr ? !curr.selected : true;
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) =>
          acc.id === accountId ? { ...acc, selected: nextSelected } : acc
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_accounts')
          .update({ selected: nextSelected })
          .eq('user_id', userId)
          .eq('id', accountId)
      );
    },

    selectAllAccounts: (selected) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) => ({ ...acc, selected })),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_accounts')
          .update({ selected })
          .eq('user_id', userId)
      );
    },

    addAccount: (account) => {
      const id = uid('acc');
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, { ...account, id }],
      }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_accounts').insert({
          id,
          user_id: userId,
          name: account.name,
          subtitle: account.subtitle ?? null,
          type: account.type,
          opening_balance: account.openingBalance,
          selected: account.selected,
          accent: account.accent,
        })
      );
    },

    deleteAccount: (accountId) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((acc) => acc.id !== accountId),
        transactions: prev.transactions.filter(
          (tx) => tx.accountId !== accountId && tx.toAccountId !== accountId
        ),
        debits: prev.debits.map((d) =>
          d.accountId === accountId ? { ...d, accountId: undefined } : d
        ),
      }));
      runCloudOp(async (userId) => {
        await supabase!
          .from('tcash_transactions')
          .delete()
          .eq('user_id', userId)
          .or(`account_id.eq.${accountId},to_account_id.eq.${accountId}`);
        await supabase!
          .from('tcash_debits')
          .update({ account_id: null })
          .eq('user_id', userId)
          .eq('account_id', accountId);
        return supabase!
          .from('tcash_accounts')
          .delete()
          .eq('user_id', userId)
          .eq('id', accountId);
      });
    },

    addTransaction: (tx) => {
      const id = uid('tx');
      setState((prev) => ({
        ...prev,
        transactions: [{ ...tx, id }, ...prev.transactions],
      }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_transactions').insert({
          id,
          user_id: userId,
          account_id: tx.accountId,
          to_account_id: tx.toAccountId ?? null,
          type: tx.type,
          amount: tx.amount,
          category: tx.category,
          note: tx.note,
          date: tx.date,
        })
      );
    },

    deleteTransaction: (txId) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((tx) => tx.id !== txId),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_transactions')
          .delete()
          .eq('user_id', userId)
          .eq('id', txId)
      );
    },

    addBudget: (budget) => {
      const id = uid('bud');
      setState((prev) => ({
        ...prev,
        budgets: [...prev.budgets, { ...budget, id }],
      }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_budgets').insert({
          id,
          user_id: userId,
          category: budget.category,
          limit_amount: budget.limit,
          period: budget.period,
          accent: budget.accent,
        })
      );
    },

    updateBudgetLimit: (id, limit) => {
      setState((prev) => ({
        ...prev,
        budgets: prev.budgets.map((b) => (b.id === id ? { ...b, limit } : b)),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_budgets')
          .update({ limit_amount: limit })
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    deleteBudget: (id) => {
      setState((prev) => ({
        ...prev,
        budgets: prev.budgets.filter((b) => b.id !== id),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_budgets')
          .delete()
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    addSavingsGoal: (goal) => {
      const id = uid('sav');
      setState((prev) => ({
        ...prev,
        savings: [...prev.savings, { ...goal, id }],
      }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_savings_goals').insert({
          id,
          user_id: userId,
          title: goal.title,
          target_amount: goal.targetAmount,
          saved_amount: goal.savedAmount,
          target_date: goal.targetDate,
          accent: goal.accent,
        })
      );
    },

    contributeSavings: (id, delta) => {
      const curr = state.savings.find((g) => g.id === id);
      if (!curr) return;
      const nextSaved = Math.max(0, curr.savedAmount + delta);
      setState((prev) => ({
        ...prev,
        savings: prev.savings.map((g) =>
          g.id === id ? { ...g, savedAmount: nextSaved } : g
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_savings_goals')
          .update({ saved_amount: nextSaved })
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    deleteSavingsGoal: (id) => {
      setState((prev) => ({
        ...prev,
        savings: prev.savings.filter((g) => g.id !== id),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_savings_goals')
          .delete()
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    addDebitEntry: (entry) => {
      const id = uid('deb');
      setState((prev) => ({
        ...prev,
        debits: [{ ...entry, id }, ...prev.debits],
      }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_debits').insert({
          id,
          user_id: userId,
          title: entry.title,
          party: entry.party,
          direction: entry.direction,
          amount: entry.amount,
          paid_amount: entry.paidAmount,
          due_date: entry.dueDate,
          settled: entry.settled,
          account_id: entry.accountId ?? null,
        })
      );
    },

    addToExistingDebit: (id, addedAmount, options) => {
      const curr = state.debits.find((d) => d.id === id);
      if (!curr) return;
      const nextAmount = curr.amount + Math.max(0, addedAmount);
      const nextSettled = curr.paidAmount >= nextAmount;
      const nextDueDate = options?.dueDate || curr.dueDate;
      const nextAccId = options?.accountId || curr.accountId;

      setState((prev) => ({
        ...prev,
        debits: prev.debits.map((d) =>
          d.id === id
            ? {
                ...d,
                amount: nextAmount,
                settled: nextSettled,
                dueDate: nextDueDate,
                accountId: nextAccId,
              }
            : d
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_debits')
          .update({
            amount: nextAmount,
            settled: nextSettled,
            due_date: nextDueDate,
            account_id: nextAccId ?? null,
          })
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    updateDebitAccount: (id, accountId) => {
      setState((prev) => ({
        ...prev,
        debits: prev.debits.map((d) =>
          d.id === id ? { ...d, accountId } : d
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_debits')
          .update({ account_id: accountId })
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    toggleDebitSettled: (id, overrideAccountId) => {
      const target = state.debits.find((d) => d.id === id);
      if (!target) return;

      const nextSettled = !target.settled;
      const resolvedAccountId =
        overrideAccountId || target.accountId || state.accounts[0]?.id;
      const remaining = Math.max(0, target.amount - target.paidAmount);
      const nextPaid = nextSettled ? target.amount : 0;

      let createdTx: Transaction | null = null;
      if (nextSettled && remaining > 0 && resolvedAccountId) {
        const isIncoming = target.direction === 'owed_to_me';
        createdTx = {
          id: uid('tx'),
          accountId: resolvedAccountId,
          type: isIncoming ? 'credit' : 'debit',
          amount: remaining,
          category: isIncoming ? 'Refund' : 'EMI & Loans',
          note: `${isIncoming ? 'Received' : 'Paid'}: ${target.title} (${target.party})`,
          date: new Date().toISOString(),
        };
      }

      setState((prev) => ({
        ...prev,
        transactions: createdTx
          ? [createdTx, ...prev.transactions]
          : prev.transactions,
        debits: prev.debits.map((d) =>
          d.id === id
            ? {
                ...d,
                accountId: resolvedAccountId ?? d.accountId,
                settled: nextSettled,
                paidAmount: nextPaid,
              }
            : d
        ),
      }));

      runCloudOp(async (userId) => {
        if (createdTx) {
          await supabase!.from('tcash_transactions').insert({
            id: createdTx.id,
            user_id: userId,
            account_id: createdTx.accountId,
            to_account_id: null,
            type: createdTx.type,
            amount: createdTx.amount,
            category: createdTx.category,
            note: createdTx.note,
            date: createdTx.date,
          });
        }
        return supabase!
          .from('tcash_debits')
          .update({
            account_id: resolvedAccountId ?? null,
            settled: nextSettled,
            paid_amount: nextPaid,
          })
          .eq('user_id', userId)
          .eq('id', id);
      });
    },

    recordDebitPayment: (id, payment, overrideAccountId, options) => {
      const target = state.debits.find((d) => d.id === id);
      if (!target || payment <= 0) return;

      const remaining = Math.max(0, target.amount - target.paidAmount);
      const applied = Math.min(remaining, payment);
      const resolvedAccountId =
        overrideAccountId || target.accountId || state.accounts[0]?.id;
      const nextPaid = target.paidAmount + applied;
      const nextSettled = nextPaid >= target.amount;

      let createdTx: Transaction | null = null;
      if (resolvedAccountId) {
        const isIncoming = target.direction === 'owed_to_me';
        createdTx = {
          id: uid('tx'),
          accountId: resolvedAccountId,
          type: isIncoming ? 'credit' : 'debit',
          amount: payment,
          category: options?.category || (isIncoming ? 'Refund' : 'Owe Repay'),
          note:
            options?.note ||
            `${isIncoming ? 'Received' : 'Repaid'}: ${target.party} (${target.title})`,
          date: options?.date || new Date().toISOString(),
        };
      }

      setState((prev) => ({
        ...prev,
        transactions: createdTx
          ? [createdTx, ...prev.transactions]
          : prev.transactions,
        debits: prev.debits.map((d) =>
          d.id === id
            ? {
                ...d,
                accountId: resolvedAccountId ?? d.accountId,
                paidAmount: nextPaid,
                settled: nextSettled,
              }
            : d
        ),
      }));

      runCloudOp(async (userId) => {
        if (createdTx) {
          await supabase!.from('tcash_transactions').insert({
            id: createdTx.id,
            user_id: userId,
            account_id: createdTx.accountId,
            to_account_id: null,
            type: createdTx.type,
            amount: createdTx.amount,
            category: createdTx.category,
            note: createdTx.note,
            date: createdTx.date,
          });
        }
        return supabase!
          .from('tcash_debits')
          .update({
            account_id: resolvedAccountId ?? null,
            paid_amount: nextPaid,
            settled: nextSettled,
          })
          .eq('user_id', userId)
          .eq('id', id);
      });
    },

    addCustomCategory: (kind, name) => {
      const clean = name.trim();
      if (!clean) return;
      const nextExp =
        kind === 'expense' &&
        !state.customExpenseCategories.some(
          (c) => c.toLowerCase() === clean.toLowerCase()
        )
          ? [...state.customExpenseCategories, clean]
          : state.customExpenseCategories;
      const nextInc =
        kind === 'income' &&
        !state.customIncomeCategories.some(
          (c) => c.toLowerCase() === clean.toLowerCase()
        )
          ? [...state.customIncomeCategories, clean]
          : state.customIncomeCategories;

      setState((prev) => ({
        ...prev,
        customExpenseCategories: nextExp,
        customIncomeCategories: nextInc,
      }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_user_preferences').upsert({
          user_id: userId,
          hide_numbers: state.hideNumbers,
          custom_expense_categories: nextExp,
          custom_income_categories: nextInc,
          seeded: true,
          updated_at: new Date().toISOString(),
        })
      );
    },

    deleteDebitEntry: (id) => {
      setState((prev) => ({
        ...prev,
        debits: prev.debits.filter((d) => d.id !== id),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_debits')
          .delete()
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    addPurchaseItem: (item) => {
      const id = uid('pur');
      setState((prev) => ({
        ...prev,
        purchaseList: [{ ...item, id }, ...prev.purchaseList],
      }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_purchase_items').insert({
          id,
          user_id: userId,
          name: item.name,
          priority: item.priority,
          estimated_budget: item.estimatedBudget,
          in_cart: item.inCart,
          purchased: Boolean(item.purchased),
          actual_spent: item.actualSpent ?? null,
          purchased_at: item.purchasedAt ?? null,
          account_id: item.accountId ?? null,
        })
      );
    },

    togglePurchaseInCart: (id) => {
      const curr = state.purchaseList.find((p) => p.id === id);
      if (!curr) return;
      const nextCart = !curr.inCart;
      setState((prev) => ({
        ...prev,
        purchaseList: prev.purchaseList.map((p) =>
          p.id === id ? { ...p, inCart: nextCart } : p
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_purchase_items')
          .update({ in_cart: nextCart })
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    togglePurchasePriority: (id) => {
      const curr = state.purchaseList.find((p) => p.id === id);
      if (!curr) return;
      const nextPriority = curr.priority === 'need' ? 'want' : 'need';
      setState((prev) => ({
        ...prev,
        purchaseList: prev.purchaseList.map((p) =>
          p.id === id ? { ...p, priority: nextPriority } : p
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_purchase_items')
          .update({ priority: nextPriority })
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    setAllPurchaseInCart: (inCart) => {
      setState((prev) => ({
        ...prev,
        purchaseList: prev.purchaseList.map((p) =>
          p.purchased ? p : { ...p, inCart }
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_purchase_items')
          .update({ in_cart: inCart })
          .eq('user_id', userId)
          .eq('purchased', false)
      );
    },

    markPurchaseBought: (id, actualSpent, accountId, date) => {
      const boughtAt = date || new Date().toISOString();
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
                purchasedAt: boughtAt,
              }
            : p
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_purchase_items')
          .update({
            in_cart: false,
            purchased: true,
            actual_spent: actualSpent,
            account_id: accountId ?? null,
            purchased_at: boughtAt,
          })
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    deletePurchaseItem: (id) => {
      setState((prev) => ({
        ...prev,
        purchaseList: prev.purchaseList.filter((p) => p.id !== id),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_purchase_items')
          .delete()
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    addReminder: (reminder) => {
      const id = uid('rem');
      setState((prev) => ({
        ...prev,
        reminders: [{ ...reminder, id }, ...prev.reminders],
      }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_reminders').insert({
          id,
          user_id: userId,
          title: reminder.title,
          amount: reminder.amount ?? null,
          due_date: reminder.dueDate,
          frequency: reminder.frequency,
          completed: reminder.completed,
        })
      );
    },

    toggleReminder: (id) => {
      const curr = state.reminders.find((r) => r.id === id);
      if (!curr) return;
      const nextCompleted = !curr.completed;
      setState((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === id ? { ...r, completed: nextCompleted } : r
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_reminders')
          .update({ completed: nextCompleted })
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    deleteReminder: (id) => {
      setState((prev) => ({
        ...prev,
        reminders: prev.reminders.filter((r) => r.id !== id),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_reminders')
          .delete()
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    addNote: (note) => {
      const id = uid('note');
      const updatedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        notes: [{ ...note, id, updatedAt }, ...prev.notes],
      }));
      runCloudOp(async (userId) =>
        supabase!.from('tcash_notes').insert({
          id,
          user_id: userId,
          title: note.title,
          content: note.content,
          pinned: note.pinned,
          tint: note.tint,
          updated_at: updatedAt,
        })
      );
    },

    togglePinNote: (id) => {
      const curr = state.notes.find((n) => n.id === id);
      if (!curr) return;
      const nextPinned = !curr.pinned;
      setState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, pinned: nextPinned } : n
        ),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_notes')
          .update({ pinned: nextPinned })
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    deleteNote: (id) => {
      setState((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
      runCloudOp(async (userId) =>
        supabase!
          .from('tcash_notes')
          .delete()
          .eq('user_id', userId)
          .eq('id', id)
      );
    },

    resetDemoData: () => {
      setState(INITIAL_STATE);
      runCloudOp(async (userId) => {
        const tables = [
          'tcash_accounts',
          'tcash_transactions',
          'tcash_budgets',
          'tcash_savings_goals',
          'tcash_debits',
          'tcash_purchase_items',
          'tcash_reminders',
          'tcash_notes',
        ];
        await Promise.all(
          tables.map((t) => supabase!.from(t).delete().eq('user_id', userId))
        );
        await seedCloudUser(userId, INITIAL_STATE);
        return { error: null };
      });
    },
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
