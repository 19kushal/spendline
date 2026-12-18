export type AccountType = 'depository' | 'credit';

export type TransactionType = 'expense' | 'refund' | 'transfer';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  institution?: string;
  accountMask: string | null;
}

export interface BudgetCategory {
  id: string;
  name: string;
  allocatedAmount: number;
  spentAmount: number;
  color?: string;
}

export interface Transaction {
  id: string;
  date: string;
  merchantName: string;
  category: string;
  categoryId: string | null;
  accountId: string;
  accountName: string;
  accountType: AccountType;
  transferToAccountId: string | null;
  transferToAccountName: string | null;
  transactionType: TransactionType;
  note: string | null;
  amount: number;
  isPending?: boolean;
}

export interface UserBudgetSettings {
  defaultAccountId: string | null;
  budgetCycleStartDay: number;
}

export const CATEGORY_COLORS: Record<string, string> = {
  Rent: '#0071E3',
  Food: '#FF9F0A',
  Utilities: '#30B0C7',
  Transport: '#5E5CE6',
  Entertainment: '#BF5AF2',
};

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number);
  if (!year || !month || !day) return dateString;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
