export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'I Owe',
  'Refund',
  'Interest',
  'Gift',
  'Transfer',
  'Other',
];

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Bills & Utilities',
  'Shopping',
  'Purchase',
  'Rent & Home',
  'Health',
  'Entertainment',
  'Education',
  'Owe Repay',
  'EMI & Loans',
  'Other',
];

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatINR(amount: number, hideNumbers = false): string {
  if (hideNumbers) {
    return '₹ •••••';
  }
  return inrFormatter.format(amount);
}

export function formatSignedINR(
  amount: number,
  type: 'credit' | 'debit' | 'transfer',
  hideNumbers = false
): string {
  if (hideNumbers) {
    if (type === 'transfer') return '⇄ ₹ ••••';
    return type === 'credit' ? '+₹ ••••' : '-₹ ••••';
  }
  const formatted = inrFormatter.format(Math.abs(amount));
  if (type === 'transfer') return formatted;
  return type === 'credit' ? `+${formatted}` : `-${formatted}`;
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return `Today, ${date.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })}`;
  }

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
