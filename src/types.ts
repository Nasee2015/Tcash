export type NavTab =
  | 'home'
  | 'reports'
  | 'budget'
  | 'savings'
  | 'debits'
  | 'purchase'
  | 'reminders'
  | 'notes';

export type AccountType = 'bank' | 'upi' | 'cash' | 'card' | 'wallet';

export type PastelAccent = 'sky' | 'lavender' | 'mint' | 'peach' | 'rose' | 'amber';

export interface Account {
  id: string;
  name: string;
  subtitle?: string;
  type: AccountType;
  openingBalance: number;
  selected: boolean;
  accent: PastelAccent;
}

export type TransactionType = 'credit' | 'debit' | 'transfer';

export interface Transaction {
  id: string;
  accountId: string;
  toAccountId?: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  date: string; // ISO datetime string
}

export interface BudgetItem {
  id: string;
  category: string;
  limit: number;
  period: 'monthly' | 'weekly';
  accent: PastelAccent;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string;
  accent: PastelAccent;
}

export type DebitDirection = 'i_owe' | 'owed_to_me' | 'recurring_emi';

export interface DebitEntry {
  id: string;
  title: string;
  party: string;
  direction: DebitDirection;
  amount: number;
  paidAmount: number;
  dueDate: string;
  settled: boolean;
  accountId?: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  amount?: number;
  dueDate: string;
  frequency: 'once' | 'monthly' | 'weekly';
  completed: boolean;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  tint: PastelAccent;
  updatedAt: string;
}

export type PurchasePriority = 'need' | 'want';

export interface PurchaseItem {
  id: string;
  name: string;
  priority: PurchasePriority;
  estimatedBudget: number;
  inCart: boolean;
  purchased?: boolean;
  actualSpent?: number;
  purchasedAt?: string;
  accountId?: string;
}

export interface AppState {
  accounts: Account[];
  transactions: Transaction[];
  budgets: BudgetItem[];
  savings: SavingsGoal[];
  debits: DebitEntry[];
  purchaseList: PurchaseItem[];
  reminders: ReminderItem[];
  notes: NoteItem[];
  customExpenseCategories: string[];
  customIncomeCategories: string[];
  hideNumbers: boolean;
}
