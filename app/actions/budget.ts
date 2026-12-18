'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import type { AccountType, TransactionType } from '@/types/budget';

/**
 * Computes the signed delta to apply to an account's `current_balance`.
 * - For `depository` (cash): expense/outgoing transfer decreases cash; refund/incoming increases cash.
 * - For `credit` (debt): expense/outgoing increases debt; refund/incoming payment decreases debt.
 */
function computeAccountDelta(
  accountType: AccountType,
  direction: 'outflow' | 'inflow',
  amount: number
): number {
  if (accountType === 'credit') {
    return direction === 'outflow' ? amount : -amount;
  }
  return direction === 'outflow' ? -amount : amount;
}

function roundMoney(value: number): number {
  return Number(value.toFixed(2));
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export async function addTransactionAction(formData: {
  merchantName: string;
  categoryId: string | null;
  accountId: string;
  amount: number;
  date?: string;
  transactionType?: TransactionType;
  transferToAccountId?: string | null;
  note?: string | null;
}): Promise<{ id: string }> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const transactionType: TransactionType = formData.transactionType ?? 'expense';
  const amount = roundMoney(Number(formData.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Amount must be greater than $0.00.');
  }

  const merchantName =
    formData.merchantName.trim() ||
    (transactionType === 'transfer'
      ? 'Account Transfer'
      : transactionType === 'refund'
        ? 'Refund'
        : 'Quick Expense');

  const note = formData.note?.trim() || null;
  const date = formData.date || new Date().toISOString().split('T')[0];

  // 1. Verify source account ownership
  const { data: sourceAccount, error: accountError } = await supabase
    .from('accounts')
    .select('id, type, current_balance')
    .eq('id', formData.accountId)
    .eq('user_id', user.id)
    .single();

  if (accountError || !sourceAccount) {
    throw new Error('Account not found or access denied.');
  }

  // 2. If transfer, verify destination account ownership
  let destAccount: { id: string; type: string; current_balance: number } | null =
    null;
  if (transactionType === 'transfer') {
    if (!formData.transferToAccountId) {
      throw new Error('Select a destination account for a transfer.');
    }
    if (formData.transferToAccountId === sourceAccount.id) {
      throw new Error('Source and destination accounts must be different.');
    }
    const { data: target, error: targetErr } = await supabase
      .from('accounts')
      .select('id, type, current_balance')
      .eq('id', formData.transferToAccountId)
      .eq('user_id', user.id)
      .single();

    if (targetErr || !target) {
      throw new Error('Destination account not found or access denied.');
    }
    destAccount = target;
  }

  // 3. Insert transaction
  const { data: inserted, error: insertError } = await supabase
    .from('transactions')
    .insert({
      user_id: user.id,
      account_id: sourceAccount.id,
      category_id: transactionType === 'transfer' ? null : formData.categoryId,
      amount,
      merchant_name: merchantName,
      date,
      is_pending: false,
      transaction_type: transactionType,
      transfer_to_account_id: destAccount?.id ?? null,
      note,
    })
    .select('id')
    .single();

  if (insertError || !inserted) {
    throw new Error(insertError?.message ?? 'Failed to save transaction.');
  }

  // 4. Reconcile source account balance
  const sourceDirection = transactionType === 'refund' ? 'inflow' : 'outflow';
  const sourceDelta = computeAccountDelta(
    sourceAccount.type as AccountType,
    sourceDirection,
    amount
  );
  const newSourceBalance = roundMoney(
    Number(sourceAccount.current_balance) + sourceDelta
  );

  const { error: sourceUpdateErr } = await supabase
    .from('accounts')
    .update({ current_balance: newSourceBalance })
    .eq('id', sourceAccount.id)
    .eq('user_id', user.id);

  if (sourceUpdateErr) {
    throw new Error(sourceUpdateErr.message);
  }

  // 5. Reconcile destination account balance for transfers
  if (destAccount) {
    const destDelta = computeAccountDelta(
      destAccount.type as AccountType,
      'inflow',
      amount
    );
    const newDestBalance = roundMoney(
      Number(destAccount.current_balance) + destDelta
    );

    const { error: destUpdateErr } = await supabase
      .from('accounts')
      .update({ current_balance: newDestBalance })
      .eq('id', destAccount.id)
      .eq('user_id', user.id);

    if (destUpdateErr) {
      throw new Error(destUpdateErr.message);
    }
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
  return { id: inserted.id };
}

export async function deleteTransactionAction(transactionId: string) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  // 1. Fetch existing transaction
  const { data: txn, error: fetchErr } = await supabase
    .from('transactions')
    .select('id, account_id, transfer_to_account_id, amount, transaction_type')
    .eq('id', transactionId)
    .eq('user_id', user.id)
    .single();

  if (fetchErr || !txn) {
    throw new Error('Transaction not found.');
  }

  // 2. Delete transaction
  const { error: delErr } = await supabase
    .from('transactions')
    .delete()
    .eq('id', txn.id)
    .eq('user_id', user.id);

  if (delErr) {
    throw new Error(delErr.message);
  }

  // 3. Reverse balance impact on source account
  const txnType = (txn.transaction_type ?? 'expense') as TransactionType;
  const amount = Number(txn.amount);

  const { data: sourceAcc } = await supabase
    .from('accounts')
    .select('id, type, current_balance')
    .eq('id', txn.account_id)
    .eq('user_id', user.id)
    .single();

  if (sourceAcc) {
    const origDirection = txnType === 'refund' ? 'inflow' : 'outflow';
    const origDelta = computeAccountDelta(
      sourceAcc.type as AccountType,
      origDirection,
      amount
    );
    await supabase
      .from('accounts')
      .update({
        current_balance: roundMoney(Number(sourceAcc.current_balance) - origDelta),
      })
      .eq('id', sourceAcc.id)
      .eq('user_id', user.id);
  }

  // 4. Reverse balance impact on destination account if transfer
  if (txnType === 'transfer' && txn.transfer_to_account_id) {
    const { data: destAcc } = await supabase
      .from('accounts')
      .select('id, type, current_balance')
      .eq('id', txn.transfer_to_account_id)
      .eq('user_id', user.id)
      .single();

    if (destAcc) {
      const origDestDelta = computeAccountDelta(
        destAcc.type as AccountType,
        'inflow',
        amount
      );
      await supabase
        .from('accounts')
        .update({
          current_balance: roundMoney(
            Number(destAcc.current_balance) - origDestDelta
          ),
        })
        .eq('id', destAcc.id)
        .eq('user_id', user.id);
    }
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function moveTransactionAccountAction(formData: {
  transactionId: string;
  newAccountId: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const { data: txn, error: txnErr } = await supabase
    .from('transactions')
    .select('id, account_id, amount, transaction_type')
    .eq('id', formData.transactionId)
    .eq('user_id', user.id)
    .single();

  if (txnErr || !txn) {
    throw new Error('Transaction not found.');
  }

  const txnType = (txn.transaction_type ?? 'expense') as TransactionType;
  if (txnType === 'transfer') {
    throw new Error('Transfers cannot be moved; delete and re-enter instead.');
  }

  if (txn.account_id === formData.newAccountId) {
    return;
  }

  const { data: accounts, error: accErr } = await supabase
    .from('accounts')
    .select('id, type, current_balance')
    .in('id', [txn.account_id, formData.newAccountId])
    .eq('user_id', user.id);

  if (accErr || !accounts) {
    throw new Error('Failed to load accounts.');
  }

  const oldAcc = accounts.find((a) => a.id === txn.account_id);
  const newAcc = accounts.find((a) => a.id === formData.newAccountId);

  if (!oldAcc || !newAcc) {
    throw new Error('Target account not found or access denied.');
  }

  const amount = Number(txn.amount);
  const direction = txnType === 'refund' ? 'inflow' : 'outflow';

  // 1. Update transaction account_id
  const { error: updateTxnErr } = await supabase
    .from('transactions')
    .update({ account_id: newAcc.id })
    .eq('id', txn.id)
    .eq('user_id', user.id);

  if (updateTxnErr) {
    throw new Error(updateTxnErr.message);
  }

  // 2. Reverse old account balance
  const oldDelta = computeAccountDelta(
    oldAcc.type as AccountType,
    direction,
    amount
  );
  await supabase
    .from('accounts')
    .update({
      current_balance: roundMoney(Number(oldAcc.current_balance) - oldDelta),
    })
    .eq('id', oldAcc.id)
    .eq('user_id', user.id);

  // 3. Apply to new account balance
  const newDelta = computeAccountDelta(
    newAcc.type as AccountType,
    direction,
    amount
  );
  await supabase
    .from('accounts')
    .update({
      current_balance: roundMoney(Number(newAcc.current_balance) + newDelta),
    })
    .eq('id', newAcc.id)
    .eq('user_id', user.id);

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function updateTransactionAction(formData: {
  transactionId: string;
  merchantName: string;
  categoryId: string | null;
  accountId: string;
  amount: number;
  date: string;
  note: string | null;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const newAmount = roundMoney(Number(formData.amount));
  if (!Number.isFinite(newAmount) || newAmount <= 0) {
    throw new Error('Amount must be greater than $0.00.');
  }

  const { data: existing, error: fetchErr } = await supabase
    .from('transactions')
    .select('id, account_id, transfer_to_account_id, amount, transaction_type')
    .eq('id', formData.transactionId)
    .eq('user_id', user.id)
    .single();

  if (fetchErr || !existing) {
    throw new Error('Transaction not found.');
  }

  const txnType = (existing.transaction_type ?? 'expense') as TransactionType;
  const oldAmount = Number(existing.amount);
  const merchantName =
    formData.merchantName.trim() ||
    (txnType === 'transfer'
      ? 'Account Transfer'
      : txnType === 'refund'
        ? 'Refund'
        : 'Expense');

  const targetAccountId =
    txnType === 'transfer' ? existing.account_id : formData.accountId;

  const accountIdsToFetch = Array.from(
    new Set(
      [
        existing.account_id,
        targetAccountId,
        existing.transfer_to_account_id,
      ].filter((id): id is string => Boolean(id))
    )
  );

  const { data: accRows, error: accErr } = await supabase
    .from('accounts')
    .select('id, type, current_balance')
    .in('id', accountIdsToFetch)
    .eq('user_id', user.id);

  if (accErr || !accRows) {
    throw new Error('Failed to load account balances.');
  }

  const balanceMap = new Map(
    accRows.map((a) => [
      a.id,
      { type: a.type as AccountType, balance: Number(a.current_balance) },
    ])
  );

  if (!balanceMap.has(targetAccountId)) {
    throw new Error('Selected account not found.');
  }

  // Reverse old balance impact
  const origDirection = txnType === 'refund' ? 'inflow' : 'outflow';
  const oldSrc = balanceMap.get(existing.account_id);
  if (oldSrc) {
    oldSrc.balance = roundMoney(
      oldSrc.balance - computeAccountDelta(oldSrc.type, origDirection, oldAmount)
    );
  }
  if (txnType === 'transfer' && existing.transfer_to_account_id) {
    const oldDest = balanceMap.get(existing.transfer_to_account_id);
    if (oldDest) {
      oldDest.balance = roundMoney(
        oldDest.balance - computeAccountDelta(oldDest.type, 'inflow', oldAmount)
      );
    }
  }

  // Apply new balance impact
  const newSrc = balanceMap.get(targetAccountId);
  if (newSrc) {
    newSrc.balance = roundMoney(
      newSrc.balance + computeAccountDelta(newSrc.type, origDirection, newAmount)
    );
  }
  if (txnType === 'transfer' && existing.transfer_to_account_id) {
    const newDest = balanceMap.get(existing.transfer_to_account_id);
    if (newDest) {
      newDest.balance = roundMoney(
        newDest.balance + computeAccountDelta(newDest.type, 'inflow', newAmount)
      );
    }
  }

  // Update transaction row
  const { error: updateTxnErr } = await supabase
    .from('transactions')
    .update({
      merchant_name: merchantName,
      category_id: txnType === 'transfer' ? null : formData.categoryId,
      account_id: targetAccountId,
      amount: newAmount,
      date: formData.date,
      note: formData.note?.trim() || null,
    })
    .eq('id', existing.id)
    .eq('user_id', user.id);

  if (updateTxnErr) {
    throw new Error(updateTxnErr.message);
  }

  // Persist reconciled account balances
  for (const [accId, info] of balanceMap.entries()) {
    const { error: balErr } = await supabase
      .from('accounts')
      .update({ current_balance: info.balance })
      .eq('id', accId)
      .eq('user_id', user.id);
    if (balErr) {
      throw new Error(balErr.message);
    }
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function updateCategoryLimitAction(formData: {
  categoryId: string;
  allocatedLimit: number;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  if (!Number.isFinite(formData.allocatedLimit) || formData.allocatedLimit < 0) {
    throw new Error('Allocated limit must be a non-negative number.');
  }

  const { error } = await supabase
    .from('categories')
    .update({ allocated_limit: roundMoney(formData.allocatedLimit) })
    .eq('id', formData.categoryId)
    .eq('user_id', user.id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/');
}

export async function updateAccountBalanceAction(formData: {
  accountId: string;
  newBalance: number;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  if (!Number.isFinite(formData.newBalance)) {
    throw new Error('Enter a valid balance amount.');
  }

  const { error } = await supabase
    .from('accounts')
    .update({ current_balance: roundMoney(formData.newBalance) })
    .eq('id', formData.accountId)
    .eq('user_id', user.id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function setDefaultAccountAction(accountId: string) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  // Verify ownership
  const { data: account, error: accErr } = await supabase
    .from('accounts')
    .select('id')
    .eq('id', accountId)
    .eq('user_id', user.id)
    .single();

  if (accErr || !account) {
    throw new Error('Account not found or access denied.');
  }

  await saveUserProfilePreferences(supabase, user.id, {
    default_account_id: accountId,
  });

  revalidatePath('/');
  revalidatePath('/quick-add');
}

async function saveUserProfilePreferences(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  patch: {
    default_account_id?: string | null;
    budget_cycle_start_day?: number;
  }
) {
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .or(`user_id.eq.${userId},id.eq.${userId}`)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', existing.id);
    if (error) throw new Error(error.message);
    return;
  }

  const { error } = await supabase.from('profiles').insert({
    id: userId,
    user_id: userId,
    ...patch,
  });
  if (error) throw new Error(error.message);
}

export async function updateBudgetCycleAction(startDay: number) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const clamped = Math.min(28, Math.max(1, Math.floor(startDay)));

  await saveUserProfilePreferences(supabase, user.id, {
    budget_cycle_start_day: clamped,
  });

  revalidatePath('/');
}

export async function completeOnboardingAction(formData: {
  budgetCycleStartDay: number;
  defaultAccountTempId: string;
  accounts: Array<{
    tempId: string;
    name: string;
    type: AccountType;
    currentBalance: number;
    mask: string | null;
  }>;
  categories: Array<{
    name: string;
    allocatedLimit: number;
    color: string;
  }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  if (!formData.accounts.length) {
    throw new Error('Add at least one account to finish setup.');
  }
  if (!formData.categories.length) {
    throw new Error('Add at least one budget category to finish setup.');
  }

  const cycleStartDay = Math.min(
    28,
    Math.max(1, Math.floor(formData.budgetCycleStartDay || 1))
  );

  // 1. Insert user's real accounts (reuse if an earlier partial attempt already saved them)
  const { data: existingAccounts } = await supabase
    .from('accounts')
    .select('id')
    .eq('user_id', user.id);

  let accountIds: string[] = (existingAccounts ?? []).map((a) => a.id);

  if (accountIds.length === 0) {
    const accountsToInsert = formData.accounts.map((acc) => ({
      user_id: user.id,
      name: acc.name.trim(),
      type: acc.type,
      current_balance: Number.isFinite(acc.currentBalance)
        ? roundMoney(acc.currentBalance)
        : 0,
      mask: acc.mask?.trim().slice(-4) || null,
    }));

    const { data: insertedAccounts, error: accErr } = await supabase
      .from('accounts')
      .insert(accountsToInsert)
      .select('id');

    if (accErr || !insertedAccounts || insertedAccounts.length === 0) {
      throw new Error(accErr?.message ?? 'Failed to save your accounts.');
    }
    accountIds = insertedAccounts.map((a) => a.id);
  }

  // Match the chosen default account by index
  const defaultIndex = Math.max(
    0,
    formData.accounts.findIndex(
      (a) => a.tempId === formData.defaultAccountTempId
    )
  );
  const defaultAccountId = accountIds[defaultIndex] ?? accountIds[0];

  // 2. Save default account & billing cycle on profiles (supports user_id NOT NULL)
  await saveUserProfilePreferences(supabase, user.id, {
    default_account_id: defaultAccountId,
    budget_cycle_start_day: cycleStartDay,
  });

  // 3. Insert user's real budget categories (zero fake transactions)
  const { data: existingCategories } = await supabase
    .from('categories')
    .select('id')
    .eq('user_id', user.id)
    .limit(1);

  if (!existingCategories || existingCategories.length === 0) {
    const categoriesToInsert = formData.categories.map((cat) => ({
      user_id: user.id,
      name: cat.name.trim(),
      allocated_limit: Number.isFinite(cat.allocatedLimit)
        ? roundMoney(Math.max(0, cat.allocatedLimit))
        : 0,
      color: cat.color || '#0071E3',
    }));

    const { error: catErr } = await supabase
      .from('categories')
      .insert(categoriesToInsert);

    if (catErr) {
      throw new Error(catErr.message);
    }
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function createCategoryAction(formData: {
  name: string;
  allocatedLimit: number;
  color: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const trimmedName = formData.name.trim();
  if (!trimmedName) {
    throw new Error('Category name is required.');
  }

  const limit = Number.isFinite(formData.allocatedLimit)
    ? roundMoney(Math.max(0, formData.allocatedLimit))
    : 0;

  const { error } = await supabase.from('categories').insert({
    user_id: user.id,
    name: trimmedName,
    allocated_limit: limit,
    color: formData.color || '#0071E3',
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function updateCategoryAction(formData: {
  categoryId: string;
  name: string;
  allocatedLimit: number;
  color: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const trimmedName = formData.name.trim();
  if (!trimmedName) {
    throw new Error('Category name is required.');
  }

  if (
    !Number.isFinite(formData.allocatedLimit) ||
    formData.allocatedLimit < 0
  ) {
    throw new Error('Allocated limit must be a non-negative number.');
  }

  const { error } = await supabase
    .from('categories')
    .update({
      name: trimmedName,
      allocated_limit: roundMoney(formData.allocatedLimit),
      color: formData.color || '#0071E3',
    })
    .eq('id', formData.categoryId)
    .eq('user_id', user.id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function deleteCategoryAction(categoryId: string) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const { data: allCats, error: countErr } = await supabase
    .from('categories')
    .select('id')
    .eq('user_id', user.id);

  if (countErr) {
    throw new Error(countErr.message);
  }

  if ((allCats?.length ?? 0) <= 1) {
    throw new Error('Keep at least one budget category.');
  }

  // Preserve transaction history by detaching them to Uncategorized
  const { error: detachErr } = await supabase
    .from('transactions')
    .update({ category_id: null })
    .eq('category_id', categoryId)
    .eq('user_id', user.id);

  if (detachErr) {
    throw new Error(detachErr.message);
  }

  const { error: delErr } = await supabase
    .from('categories')
    .delete()
    .eq('id', categoryId)
    .eq('user_id', user.id);

  if (delErr) {
    throw new Error(delErr.message);
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function createAccountAction(formData: {
  name: string;
  type: AccountType;
  currentBalance: number;
  mask: string | null;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const trimmedName = formData.name.trim();
  if (!trimmedName) {
    throw new Error('Account name is required.');
  }

  const balance = Number.isFinite(formData.currentBalance)
    ? roundMoney(formData.currentBalance)
    : 0;

  const { error } = await supabase.from('accounts').insert({
    user_id: user.id,
    name: trimmedName,
    type: formData.type,
    current_balance: balance,
    mask: formData.mask?.trim().slice(-4) || null,
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function updateAccountAction(formData: {
  accountId: string;
  name: string;
  type: AccountType;
  currentBalance: number;
  mask: string | null;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const trimmedName = formData.name.trim();
  if (!trimmedName) {
    throw new Error('Account name is required.');
  }

  if (!Number.isFinite(formData.currentBalance)) {
    throw new Error('Enter a valid balance amount.');
  }

  const { error } = await supabase
    .from('accounts')
    .update({
      name: trimmedName,
      type: formData.type,
      current_balance: roundMoney(formData.currentBalance),
      mask: formData.mask?.trim().slice(-4) || null,
    })
    .eq('id', formData.accountId)
    .eq('user_id', user.id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function deleteAccountAction(accountId: string) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const { data: allAccounts, error: listErr } = await supabase
    .from('accounts')
    .select('id')
    .eq('user_id', user.id);

  if (listErr) {
    throw new Error(listErr.message);
  }

  if ((allAccounts?.length ?? 0) <= 1) {
    throw new Error('Keep at least one account.');
  }

  const fallbackAccountId =
    allAccounts?.find((a) => a.id !== accountId)?.id ?? null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, default_account_id')
    .or(`user_id.eq.${user.id},id.eq.${user.id}`)
    .maybeSingle();

  if (profile?.default_account_id === accountId) {
    await saveUserProfilePreferences(supabase, user.id, {
      default_account_id: fallbackAccountId,
    });
  }

  // Clear transfer references to this account
  await supabase
    .from('transactions')
    .update({ transfer_to_account_id: null })
    .eq('transfer_to_account_id', accountId)
    .eq('user_id', user.id);

  // Remove transactions tied to this account
  const { error: txnDelErr } = await supabase
    .from('transactions')
    .delete()
    .eq('account_id', accountId)
    .eq('user_id', user.id);

  if (txnDelErr) {
    throw new Error(txnDelErr.message);
  }

  const { error: delErr } = await supabase
    .from('accounts')
    .delete()
    .eq('id', accountId)
    .eq('user_id', user.id);

  if (delErr) {
    throw new Error(delErr.message);
  }

  revalidatePath('/');
  revalidatePath('/quick-add');
}

export async function updateProfileAction(formData: {
  fullName: string;
  budgetCycleStartDay: number;
  defaultAccountId: string | null;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const clampedDay = Math.min(
    28,
    Math.max(1, Math.floor(formData.budgetCycleStartDay || 1))
  );
  const trimmedName = formData.fullName.trim();

  const { error: metaErr } = await supabase.auth.updateUser({
    data: {
      full_name: trimmedName,
      budget_cycle_start_day: clampedDay,
    },
  });

  if (metaErr) {
    throw new Error(metaErr.message);
  }

  await saveUserProfilePreferences(supabase, user.id, {
    budget_cycle_start_day: clampedDay,
    ...(formData.defaultAccountId
      ? { default_account_id: formData.defaultAccountId }
      : {}),
  });

  revalidatePath('/');
  revalidatePath('/quick-add');
}
