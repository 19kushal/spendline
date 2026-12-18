'use client';

import React, { useState, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Wallet,
  PieChart,
  Plus,
  LayoutDashboard,
  Receipt,
  Menu,
  X,
  CheckCircle2,
  LogOut,
  Zap,
  CalendarDays,
} from 'lucide-react';
import {
  Account,
  AccountType,
  BudgetCategory,
  Transaction,
  TransactionType,
  formatCurrency,
  getTodayISO,
} from '@/types/budget';
import { BillingCycleWindow, formatOrdinalDay } from '@/lib/billing-cycle';
import {
  addTransactionAction,
  deleteTransactionAction,
  moveTransactionAccountAction,
  updateCategoryLimitAction,
  updateAccountBalanceAction,
  setDefaultAccountAction,
  updateBudgetCycleAction,
  signOutAction,
} from '@/app/actions/budget';
import { AccountBalancesSection } from '@/components/dashboard/account-balances';
import { VisualAnalyticsSection } from '@/components/dashboard/visual-analytics';
import { BudgetDistributionSection } from '@/components/dashboard/budget-distribution';
import { RecentTransactionsSection } from '@/components/dashboard/recent-transactions';
import { OnboardingTour } from '@/components/dashboard/onboarding-tour';

export function DashboardClient({
  userEmail,
  accounts,
  categories,
  transactions,
  defaultAccountId,
  activeCycle,
  preferredAccountType,
}: {
  userEmail: string;
  accounts: Account[];
  categories: BudgetCategory[];
  transactions: Transaction[];
  defaultAccountId: string | null;
  activeCycle: BillingCycleWindow;
  preferredAccountType: AccountType;
}) {
  const router = useRouter();

  const [activeNav, setActiveNav] = useState<
    'dashboard' | 'accounts' | 'budgets' | 'transactions'
  >('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [syncBanner, setSyncBanner] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Add transaction modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTxnType, setNewTxnType] = useState<TransactionType>('expense');
  const [newMerchant, setNewMerchant] = useState('');
  const [newCategoryId, setNewCategoryId] = useState<string>(
    categories[0]?.id ?? ''
  );
  const [newAccountId, setNewAccountId] = useState<string>(
    defaultAccountId ?? accounts[0]?.id ?? ''
  );
  const [newTransferToAccountId, setNewTransferToAccountId] = useState<string>(
    accounts.find((a) => a.id !== (defaultAccountId ?? accounts[0]?.id))?.id ??
      ''
  );
  const [newAmount, setNewAmount] = useState('');
  const [newDate, setNewDate] = useState(getTodayISO());
  const [newNote, setNewNote] = useState('');

  // Edit category modal
  const [editingCategory, setEditingCategory] =
    useState<BudgetCategory | null>(null);
  const [newAllocation, setNewAllocation] = useState('');

  // Sync account balance modal
  const [syncingAccount, setSyncingAccount] = useState<Account | null>(null);
  const [newBalanceValue, setNewBalanceValue] = useState('');

  // Billing cycle modal
  const [isCycleModalOpen, setIsCycleModalOpen] = useState(false);
  const [selectedCycleDay, setSelectedCycleDay] = useState<number>(
    activeCycle.startDay
  );

  const totalAllocated = useMemo(
    () => categories.reduce((sum, c) => sum + c.allocatedAmount, 0),
    [categories]
  );
  const totalSpent = useMemo(
    () => categories.reduce((sum, c) => sum + c.spentAmount, 0),
    [categories]
  );
  const totalRemainingBudget = Math.max(0, totalAllocated - totalSpent);

  const effectiveCategoryId = newCategoryId || categories[0]?.id || '';
  const effectiveAccountId =
    newAccountId || defaultAccountId || accounts[0]?.id || '';
  const effectiveTransferToAccountId =
    newTransferToAccountId && newTransferToAccountId !== effectiveAccountId
      ? newTransferToAccountId
      : accounts.find((a) => a.id !== effectiveAccountId)?.id || '';

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(newAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return;

    setIsSubmitting(true);
    try {
      await addTransactionAction({
        merchantName: newMerchant.trim(),
        categoryId:
          newTxnType === 'transfer' ? null : effectiveCategoryId || null,
        accountId: effectiveAccountId,
        transferToAccountId:
          newTxnType === 'transfer' ? effectiveTransferToAccountId : null,
        transactionType: newTxnType,
        amount: parsedAmount,
        date: newDate,
        note: newNote.trim() || null,
      });
      router.refresh();
      setNewMerchant('');
      setNewAmount('');
      setNewNote('');
      setIsAddModalOpen(false);
      setSyncBanner(
        `Saved ${newTxnType} of ${formatCurrency(parsedAmount)} to Supabase.`
      );
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to save transaction.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMoveTransactionAccount = async (
    txn: Transaction,
    targetAccountId: string
  ) => {
    if (txn.accountId === targetAccountId) return;
    const targetName =
      accounts.find((a) => a.id === targetAccountId)?.name ?? 'new account';
    setIsSubmitting(true);
    try {
      await moveTransactionAccountAction({
        transactionId: txn.id,
        newAccountId: targetAccountId,
      });
      router.refresh();
      setSyncBanner(
        `Moved "${txn.merchantName}" to ${targetName} and reconciled both balances.`
      );
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to move transaction.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTransaction = async (txn: Transaction) => {
    setIsSubmitting(true);
    try {
      await deleteTransactionAction(txn.id);
      router.refresh();
      setSyncBanner(
        `Deleted "${txn.merchantName}" (${formatCurrency(txn.amount)}) and reversed balance.`
      );
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to delete transaction.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    const parsedAllocation = parseFloat(newAllocation);
    if (isNaN(parsedAllocation) || parsedAllocation < 0) return;

    setIsSubmitting(true);
    try {
      await updateCategoryLimitAction({
        categoryId: editingCategory.id,
        allocatedLimit: parsedAllocation,
      });
      router.refresh();
      setSyncBanner(
        `Updated ${editingCategory.name} cycle limit to ${formatCurrency(parsedAllocation)}.`
      );
      setEditingCategory(null);
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to update limit.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSyncBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!syncingAccount) return;
    const parsed = parseFloat(newBalanceValue);
    if (isNaN(parsed)) return;

    setIsSubmitting(true);
    try {
      await updateAccountBalanceAction({
        accountId: syncingAccount.id,
        newBalance: parsed,
      });
      router.refresh();
      setSyncBanner(
        `Synced ${syncingAccount.name} balance to ${formatCurrency(parsed)}.`
      );
      setSyncingAccount(null);
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to sync balance.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetDefaultAccount = async (accountId: string) => {
    const accName =
      accounts.find((a) => a.id === accountId)?.name ?? 'Account';
    setIsSubmitting(true);
    try {
      await setDefaultAccountAction(accountId);
      router.refresh();
      setSyncBanner(`${accName} is now your Quick-Add default account.`);
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to update default account.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveBillingCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await updateBudgetCycleAction(selectedCycleDay);
      router.refresh();
      setIsCycleModalOpen(false);
      setSyncBanner(
        `Budget billing cycle now starts on the ${formatOrdinalDay(selectedCycleDay)} of each month.`
      );
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to update billing cycle.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };



  const navItems: {
    id: 'dashboard' | 'accounts' | 'budgets' | 'transactions';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'accounts', label: 'Accounts', icon: Wallet },
    { id: 'budgets', label: 'Budgets', icon: PieChart },
    { id: 'transactions', label: 'Activity', icon: Receipt },
  ];

  const isEmpty = accounts.length === 0 || categories.length === 0;

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col lg:flex-row font-sans antialiased selection:bg-[#0071E3]/15 selection:text-[#0071E3]">
      <header className="flex items-center justify-between border-b border-black/[0.06] bg-white/80 backdrop-blur-xl px-4 py-3 lg:hidden sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <Image
            src="/logo.png"
            alt="Spendline logo"
            width={32}
            height={32}
            priority
            className="h-8 w-8 rounded-xl shadow-xs object-cover"
          />
          <span className="font-semibold tracking-tight text-[#1D1D1F]">
            Smart Budget
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/quick-add"
            className="inline-flex items-center gap-1 rounded-full bg-[#0071E3] px-3 py-1.5 text-xs font-medium text-white shadow-xs"
          >
            <Zap className="h-3.5 w-3.5" />
            Quick Add
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-full p-2 text-[#1D1D1F] hover:bg-black/[0.05] transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </header>

      <aside
        className={`${
          mobileMenuOpen ? 'block' : 'hidden'
        } lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-black/[0.06] bg-white/75 backdrop-blur-2xl z-20`}
      >
        <div className="hidden lg:flex h-16 items-center gap-3 px-6">
          <Image
            src="/logo.png"
            alt="Spendline logo"
            width={36}
            height={36}
            priority
            className="h-9 w-9 rounded-xl shadow-xs object-cover"
          />
          <div>
            <div className="font-semibold tracking-tight text-[#1D1D1F] leading-none">
              Smart Budget
            </div>
            <span className="text-[11px] font-medium text-[#86868B] truncate max-w-[140px] block mt-0.5">
              {userEmail}
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Sidebar">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
            Workspace
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                  isActive
                    ? 'bg-[#0071E3] text-white shadow-xs'
                    : 'text-[#1D1D1F]/80 hover:bg-black/[0.04] hover:text-[#1D1D1F]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3">
            <Link
              href="/quick-add"
              className="flex w-full items-center gap-3 rounded-2xl border border-[#0071E3]/20 bg-[#0071E3]/[0.06] px-3.5 py-2.5 text-sm font-medium text-[#0071E3] hover:bg-[#0071E3]/[0.12] transition-all"
            >
              <Zap className="h-4 w-4 shrink-0" />
              <span>Quick Add</span>
            </Link>
          </div>
        </nav>

        <div className="p-4 space-y-3">
          <div className="rounded-3xl bg-gradient-to-br from-[#1D1D1F] to-[#2C2C2E] p-5 text-white shadow-md">
            <div className="flex items-center justify-between text-xs text-white/60">
              <span>Safe-to-Spend</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">
              {formatCurrency(totalRemainingBudget)}
            </div>
            <p className="mt-1.5 text-[11px] text-white/70 leading-relaxed">
              Cycle: {activeCycle.label}
            </p>
          </div>

          <form action={signOutAction}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-black/[0.08] bg-white/80 py-2 text-xs font-medium text-[#86868B] hover:bg-white hover:text-[#1D1D1F] transition-all"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      <main className="flex-1 lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-1">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#86868B]">
                Live Supabase Sync · {activeCycle.label}
              </p>
              <h1 className="mt-0.5 text-2xl sm:text-3xl font-semibold tracking-tight text-[#1D1D1F]">
                Financial Summary
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedCycleDay(activeCycle.startDay);
                  setIsCycleModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-2 text-xs font-medium text-[#1D1D1F] shadow-2xs hover:bg-white transition-all"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[#0071E3]" />
                Cycle: {formatOrdinalDay(activeCycle.startDay)}
              </button>
              <Link
                href="/quick-add"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/90 px-4 py-2 text-xs font-medium text-[#1D1D1F] shadow-2xs hover:bg-white active:scale-[0.98] transition-all"
              >
                <Zap className="h-3.5 w-3.5 text-[#0071E3]" />
                Quick Add
              </Link>
              <button
                type="button"
                disabled={accounts.length === 0}
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0071E3] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0077ED] active:scale-[0.98] disabled:opacity-50 transition-all"
              >
                <Plus className="h-4 w-4" />
                Log Entry
              </button>
            </div>
          </div>

          {syncBanner && (
            <div className="flex items-center justify-between rounded-2xl border border-[#0071E3]/20 bg-white/90 backdrop-blur-xl px-4 py-3 text-xs font-medium text-[#1D1D1F] shadow-sm transition-all">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#0071E3] shrink-0" />
                <span>{syncBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setSyncBanner(null)}
                className="rounded-full p-1 text-[#86868B] hover:bg-black/[0.05] hover:text-[#1D1D1F]"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {isEmpty ? (
            <OnboardingTour
              initialCycleStartDay={activeCycle.startDay}
              preferredAccountType={preferredAccountType}
            />
          ) : (
            <>
              {(activeNav === 'dashboard' || activeNav === 'accounts') && (
                <AccountBalancesSection
                  accounts={accounts}
                  totalRemainingBudget={totalRemainingBudget}
                  totalSpent={totalSpent}
                  defaultAccountId={defaultAccountId}
                  onSetDefaultAccount={handleSetDefaultAccount}
                  onOpenSyncBalance={(acc) => {
                    setSyncingAccount(acc);
                    setNewBalanceValue(String(acc.balance));
                  }}
                />
              )}

              {(activeNav === 'dashboard' || activeNav === 'budgets') && (
                <VisualAnalyticsSection
                  categories={categories}
                  transactions={transactions}
                  activeCycle={activeCycle}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                />
              )}

              <div
                className={`grid grid-cols-1 gap-6 ${
                  activeNav === 'dashboard' ? 'xl:grid-cols-12' : ''
                }`}
              >
                {(activeNav === 'dashboard' || activeNav === 'budgets') && (
                  <div
                    className={
                      activeNav === 'dashboard' ? 'xl:col-span-5' : 'col-span-1'
                    }
                  >
                    <BudgetDistributionSection
                      categories={categories}
                      activeCycle={activeCycle}
                      selectedCategory={selectedCategory}
                      onSelectCategory={setSelectedCategory}
                      onOpenAdjustModal={(cat) => {
                        setEditingCategory(cat);
                        setNewAllocation(String(cat.allocatedAmount));
                      }}
                      onOpenCycleModal={() => {
                        setSelectedCycleDay(activeCycle.startDay);
                        setIsCycleModalOpen(true);
                      }}
                    />
                  </div>
                )}

                {(activeNav === 'dashboard' || activeNav === 'transactions') && (
                  <div
                    className={
                      activeNav === 'dashboard' ? 'xl:col-span-7' : 'col-span-1'
                    }
                  >
                    <RecentTransactionsSection
                      transactions={transactions}
                      categories={categories}
                      accounts={accounts}
                      selectedCategory={selectedCategory}
                      onSelectCategory={setSelectedCategory}
                      searchQuery={searchQuery}
                      onSearchChange={setSearchQuery}
                      onOpenAddTransaction={() => setIsAddModalOpen(true)}
                      onMoveTransactionAccount={handleMoveTransactionAccount}
                      onDeleteTransaction={handleDeleteTransaction}
                      isMutating={isSubmitting}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      {/* Log Entry Modal (Expense / Refund / Transfer) */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-txn-title"
        >
          <div className="w-full max-w-md rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3.5">
              <h3
                id="add-txn-title"
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                Log Transaction
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06] hover:text-[#1D1D1F]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 rounded-full bg-[#F5F5F7] p-1">
              {(['expense', 'refund', 'transfer'] as TransactionType[]).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setNewTxnType(t)}
                    className={`rounded-full py-1.5 text-xs font-medium capitalize transition-all ${
                      newTxnType === t
                        ? 'bg-white text-[#1D1D1F] shadow-xs'
                        : 'text-[#86868B] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {t}
                  </button>
                )
              )}
            </div>

            <form onSubmit={handleAddTransaction} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  {newTxnType === 'transfer'
                    ? 'Label (Optional)'
                    : 'Merchant Name'}
                </label>
                <input
                  type="text"
                  required={newTxnType !== 'transfer'}
                  value={newMerchant}
                  onChange={(e) => setNewMerchant(e.target.value)}
                  placeholder={
                    newTxnType === 'transfer'
                      ? 'e.g., Credit Card Payment'
                      : newTxnType === 'refund'
                        ? 'e.g., Target Return'
                        : "e.g., Trader Joe's"
                  }
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                    {newTxnType === 'transfer' ? 'From Account' : 'Account'}
                  </label>
                  <select
                    value={newAccountId}
                    onChange={(e) => setNewAccountId(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>

                {newTxnType === 'transfer' ? (
                  <div>
                    <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                      To Account
                    </label>
                    <select
                      value={newTransferToAccountId}
                      onChange={(e) =>
                        setNewTransferToAccountId(e.target.value)
                      }
                      className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                    >
                      {accounts
                        .filter((a) => a.id !== newAccountId)
                        .map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name}
                          </option>
                        ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                      Category Bucket
                    </label>
                    <select
                      value={newCategoryId}
                      onChange={(e) => setNewCategoryId(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                    Amount ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder="42.50"
                    className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Optional details..."
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0077ED] disabled:opacity-60"
                >
                  {isSubmitting ? 'Saving...' : 'Save & Reconcile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Category Limit Modal */}
      {editingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-budget-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3.5">
              <h3
                id="edit-budget-title"
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                {editingCategory.name} Cycle Limit
              </h3>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAllocation} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Allocated Budget ($)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  required
                  value={newAllocation}
                  onChange={(e) => setNewAllocation(e.target.value)}
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
                <p className="mt-2 text-xs text-[#86868B]">
                  Spent this cycle: {formatCurrency(editingCategory.spentAmount)}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0077ED] disabled:opacity-60"
                >
                  {isSubmitting ? 'Saving...' : 'Save Allocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Account Balance Sync Modal */}
      {syncingAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sync-balance-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3.5">
              <h3
                id="sync-balance-title"
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                Sync {syncingAccount.name}
              </h3>
              <button
                type="button"
                onClick={() => setSyncingAccount(null)}
                className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSyncBalance} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Current Actual Balance ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={newBalanceValue}
                  onChange={(e) => setNewBalanceValue(e.target.value)}
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
                <p className="mt-2 text-xs text-[#86868B]">
                  Updates your {syncingAccount.name} balance directly without
                  creating a transaction.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSyncingAccount(null)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0077ED] disabled:opacity-60"
                >
                  {isSubmitting ? 'Syncing...' : 'Update Balance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Budget Billing Cycle Modal */}
      {isCycleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cycle-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3.5">
              <h3
                id="cycle-modal-title"
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                Budget Billing Cycle
              </h3>
              <button
                type="button"
                onClick={() => setIsCycleModalOpen(false)}
                className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBillingCycle} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Monthly Reset Day
                </label>
                <select
                  value={selectedCycleDay}
                  onChange={(e) => setSelectedCycleDay(Number(e.target.value))}
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                    <option key={day} value={day}>
                      {formatOrdinalDay(day)} of each month
                      {day === 1 ? ' (Calendar Month)' : ''}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-[#86868B]">
                  Category budgets and charts calculate net spend from this day
                  each month.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCycleModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0077ED] disabled:opacity-60"
                >
                  {isSubmitting ? 'Saving...' : 'Save Cycle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
