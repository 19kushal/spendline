import type { TransactionType } from '@/types/budget';

export interface OfflineQueuedTransaction {
  clientId: string;
  queuedAt: string;
  amount: number;
  categoryId: string | null;
  categoryName: string;
  accountId: string;
  transferToAccountId: string | null;
  transactionType: TransactionType;
  merchantName: string;
  date: string;
  note: string | null;
}

const STORAGE_KEY = 'quick_budget_offline_queue_v1';

export function getOfflineQueue(): OfflineQueuedTransaction[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineTransaction(
  item: Omit<OfflineQueuedTransaction, 'clientId' | 'queuedAt'>
): OfflineQueuedTransaction {
  const entry: OfflineQueuedTransaction = {
    ...item,
    clientId:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `offline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    queuedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    const current = getOfflineQueue();
    current.push(entry);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  }

  return entry;
}

export function removeOfflineTransaction(clientId: string): void {
  if (typeof window === 'undefined') return;
  const remaining = getOfflineQueue().filter((i) => i.clientId !== clientId);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
}
