import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import {
  Account,
  AccountType,
  BudgetCategory,
  Transaction,
  TransactionType,
} from '@/types/budget';
import { getActiveBillingCycle, isDateInCycle } from '@/lib/billing-cycle';
import { DashboardClient } from '@/components/dashboard/dashboard-client';

export default async function SmartBudgetDashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  // Query profile preferences safely (falls back gracefully if migration hasn't been run yet)
  let defaultAccountId: string | null = null;
  let budgetCycleStartDay =
    Number(user.user_metadata?.budget_cycle_start_day) || 1;

  const { data: profileData } = await supabase
    .from('profiles')
    .select('default_account_id, budget_cycle_start_day')
    .or(`user_id.eq.${user.id},id.eq.${user.id}`)
    .maybeSingle();

  if (profileData) {
    defaultAccountId =
      (profileData.default_account_id as string | null) ?? null;
    if (typeof profileData.budget_cycle_start_day === 'number') {
      budgetCycleStartDay = profileData.budget_cycle_start_day;
    }
  }

  const activeCycle = getActiveBillingCycle(budgetCycleStartDay);

  const [accountsRes, categoriesRes, transactionsRes] = await Promise.all([
    supabase
      .from('accounts')
      .select('id, name, type, current_balance, mask')
      .order('type', { ascending: false }),
    supabase
      .from('categories')
      .select('id, name, allocated_limit, color')
      .order('name', { ascending: true }),
    supabase
      .from('transactions')
      .select(
        'id, account_id, category_id, amount, merchant_name, date, is_pending, transaction_type, transfer_to_account_id, note'
      )
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  // Fallback query if new transaction columns haven't been migrated yet
  let rawTransactions: Array<{
    id: string;
    account_id: string;
    category_id: string | null;
    amount: number;
    merchant_name: string;
    date: string;
    is_pending?: boolean;
    transaction_type?: string | null;
    transfer_to_account_id?: string | null;
    note?: string | null;
  }> = transactionsRes.data ?? [];

  if (transactionsRes.error) {
    const fallbackRes = await supabase
      .from('transactions')
      .select('id, account_id, category_id, amount, merchant_name, date, is_pending')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(200);
    rawTransactions = fallbackRes.data ?? [];
  }

  const rawAccounts = accountsRes.data ?? [];
  const rawCategories = categoriesRes.data ?? [];

  const accountById = new Map(
    rawAccounts.map((a) => [
      a.id,
      { name: a.name as string, type: a.type as AccountType },
    ])
  );

  const categoryNameById = new Map<string, string>(
    rawCategories.map((c) => [c.id, c.name])
  );

  // Resolve effective default account
  const effectiveDefaultAccountId =
    defaultAccountId && accountById.has(defaultAccountId)
      ? defaultAccountId
      : rawAccounts.find(
          (a) =>
            a.type ===
            ((user.user_metadata?.preferred_default_account_type as AccountType) ??
              'credit')
        )?.id ??
        rawAccounts[0]?.id ??
        null;

  // Aggregate spent per category ONLY for the active billing cycle
  // expense -> +amount, refund -> -amount, transfer -> excluded
  const spentByCategoryId = new Map<string, number>();
  for (const txn of rawTransactions) {
    const txnType = (txn.transaction_type ?? 'expense') as TransactionType;
    if (txnType === 'transfer' || !txn.category_id) continue;
    if (!isDateInCycle(txn.date, activeCycle)) continue;

    const delta = txnType === 'refund' ? -Number(txn.amount) : Number(txn.amount);
    spentByCategoryId.set(
      txn.category_id,
      (spentByCategoryId.get(txn.category_id) ?? 0) + delta
    );
  }

  const accounts: Account[] = rawAccounts.map((acc) => ({
    id: acc.id,
    name: acc.name,
    type: acc.type as AccountType,
    balance: Number(acc.current_balance),
    institution:
      acc.type === 'depository' ? 'Checking Account' : 'Credit Card',
    accountMask: acc.mask ?? '••••',
  }));

  const categories: BudgetCategory[] = rawCategories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    allocatedAmount: Number(cat.allocated_limit),
    spentAmount: Number(Math.max(0, spentByCategoryId.get(cat.id) ?? 0).toFixed(2)),
    color: cat.color ?? '#0071E3',
  }));

  const transactions: Transaction[] = rawTransactions.map((txn) => {
    const txnType = (txn.transaction_type ?? 'expense') as TransactionType;
    const accInfo = accountById.get(txn.account_id);
    const destInfo = txn.transfer_to_account_id
      ? accountById.get(txn.transfer_to_account_id)
      : undefined;

    return {
      id: txn.id,
      date: txn.date,
      merchantName: txn.merchant_name,
      category:
        txnType === 'transfer'
          ? 'Transfer'
          : txn.category_id
            ? categoryNameById.get(txn.category_id) ?? 'Uncategorized'
            : 'Uncategorized',
      categoryId: txn.category_id,
      accountId: txn.account_id,
      accountName: accInfo?.name ?? 'Account',
      accountType: accInfo?.type ?? 'credit',
      transferToAccountId: txn.transfer_to_account_id ?? null,
      transferToAccountName: destInfo?.name ?? null,
      transactionType: txnType,
      note: txn.note ?? null,
      amount: Number(txn.amount),
      isPending: txn.is_pending,
    };
  });

  const preferredAccountType =
    (user.user_metadata?.preferred_default_account_type as AccountType) ??
    'credit';
  const userFullName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '';

  return (
    <DashboardClient
      userEmail={user.email ?? 'Signed-in User'}
      userFullName={userFullName}
      accounts={accounts}
      categories={categories}
      transactions={transactions}
      defaultAccountId={effectiveDefaultAccountId}
      activeCycle={activeCycle}
      preferredAccountType={preferredAccountType}
    />
  );
}
