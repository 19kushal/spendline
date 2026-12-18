import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import type { Account, AccountType, BudgetCategory } from '@/types/budget';
import { QuickAddClient } from '@/components/quick-add/quick-add-client';

export default async function QuickAddPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login?next=/quick-add');
  }

  let defaultAccountId: string | null = null;
  const { data: profileData } = await supabase
    .from('profiles')
    .select('default_account_id')
    .or(`user_id.eq.${user.id},id.eq.${user.id}`)
    .maybeSingle();

  if (profileData?.default_account_id) {
    defaultAccountId = profileData.default_account_id as string;
  }

  const [accountsRes, categoriesRes, recentTxnsRes] = await Promise.all([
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
      .select('category_id, created_at')
      .not('category_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(60),
  ]);

  const rawAccounts = accountsRes.data ?? [];
  const rawCategories = categoriesRes.data ?? [];
  const rawRecent = recentTxnsRes.data ?? [];

  // Score categories by frequency + recency boost so most-used pills appear first
  const scoreByCategoryId = new Map<string, number>();
  rawRecent.forEach((row, index) => {
    if (!row.category_id) return;
    const recencyWeight = Math.max(1, 20 - index * 0.5);
    scoreByCategoryId.set(
      row.category_id,
      (scoreByCategoryId.get(row.category_id) ?? 0) + recencyWeight
    );
  });

  const sortedCategories: BudgetCategory[] = [...rawCategories]
    .sort((a, b) => {
      const scoreDiff =
        (scoreByCategoryId.get(b.id) ?? 0) - (scoreByCategoryId.get(a.id) ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return a.name.localeCompare(b.name);
    })
    .map((cat) => ({
      id: cat.id,
      name: cat.name,
      allocatedAmount: Number(cat.allocated_limit),
      spentAmount: 0,
      color: cat.color ?? '#0071E3',
    }));

  const accounts: Account[] = rawAccounts.map((acc) => ({
    id: acc.id,
    name: acc.name,
    type: acc.type as AccountType,
    balance: Number(acc.current_balance),
    accountMask: acc.mask ?? '••••',
  }));

  const preferredType =
    (user.user_metadata?.preferred_default_account_type as AccountType) ??
    'credit';

  const effectiveDefaultAccountId =
    defaultAccountId && accounts.some((a) => a.id === defaultAccountId)
      ? defaultAccountId
      : accounts.find((a) => a.type === preferredType)?.id ??
        accounts[0]?.id ??
        '';

  return (
    <QuickAddClient
      accounts={accounts}
      categories={sortedCategories}
      defaultAccountId={effectiveDefaultAccountId}
    />
  );
}
