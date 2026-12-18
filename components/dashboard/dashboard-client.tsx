'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import { NavLink } from '@/components/ui/nav-link';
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
  Settings,
  Trash2,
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
  updateTransactionAction,
  deleteTransactionAction,
  moveTransactionAccountAction,
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
  createAccountAction,
  updateAccountAction,
  deleteAccountAction,
  updateAccountBalanceAction,
  setDefaultAccountAction,
  updateBudgetCycleAction,
  updateProfileAction,
  signOutAction,
} from '@/app/actions/budget';
import { AccountBalancesSection } from '@/components/dashboard/account-balances';
import { VisualAnalyticsSection } from '@/components/dashboard/visual-analytics';
import { BudgetDistributionSection } from '@/components/dashboard/budget-distribution';
import { RecentTransactionsSection } from '@/components/dashboard/recent-transactions';
import { OnboardingTour } from '@/components/dashboard/onboarding-tour';

const COLOR_SWATCHES = [
  '#0071E3',
  '#34C759',
  '#FF9F0A',
  '#FF375F',
  '#5E5CE6',
  '#BF5AF2',
  '#30B0C7',
  '#64D2FF',
];

export function DashboardClient({
  userEmail,
  userFullName,
  accounts,
  categories,
  transactions,
  defaultAccountId,
  activeCycle,
  preferredAccountType,
}: {
  userEmail: string;
  userFullName: string;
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

  // Lock background body scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  // Auto-dismiss status banner after 4.5 seconds
  useEffect(() => {
    if (!syncBanner) return;
    const timer = window.setTimeout(() => setSyncBanner(null), 4500);
    return () => window.clearTimeout(timer);
  }, [syncBanner]);

  // Edit transaction modal state
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [editTxnMerchant, setEditTxnMerchant] = useState('');
  const [editTxnCategoryId, setEditTxnCategoryId] = useState('');
  const [editTxnAccountId, setEditTxnAccountId] = useState('');
  const [editTxnAmount, setEditTxnAmount] = useState('');
  const [editTxnDate, setEditTxnDate] = useState('');
  const [editTxnNote, setEditTxnNote] = useState('');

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

  // Add / Edit / Delete category modal
  const [categoryModalMode, setCategoryModalMode] = useState<
    'closed' | 'create' | 'edit'
  >('closed');
  const [editingCategory, setEditingCategory] =
    useState<BudgetCategory | null>(null);
  const [catNameInput, setCatNameInput] = useState('');
  const [catAllocationInput, setCatAllocationInput] = useState('');
  const [catColorInput, setCatColorInput] = useState('#0071E3');
  const [confirmDeleteCategory, setConfirmDeleteCategory] = useState(false);

  // Add / Edit / Delete account modal
  const [accountModalMode, setAccountModalMode] = useState<
    'closed' | 'create' | 'edit'
  >('closed');
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accNameInput, setAccNameInput] = useState('');
  const [accTypeInput, setAccTypeInput] = useState<AccountType>('depository');
  const [accMaskInput, setAccMaskInput] = useState('');
  const [accBalanceInput, setAccBalanceInput] = useState('');
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  // Sync account balance modal
  const [syncingAccount, setSyncingAccount] = useState<Account | null>(null);
  const [newBalanceValue, setNewBalanceValue] = useState('');

  // Billing cycle modal
  const [isCycleModalOpen, setIsCycleModalOpen] = useState(false);
  const [selectedCycleDay, setSelectedCycleDay] = useState<number>(
    activeCycle.startDay
  );

  // Profile & Settings modal
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileFullName, setProfileFullName] = useState(userFullName);
  const [profileCycleDay, setProfileCycleDay] = useState<number>(
    activeCycle.startDay
  );
  const [profileDefaultAccId, setProfileDefaultAccId] = useState<string>(
    defaultAccountId ?? accounts[0]?.id ?? ''
  );

  // Close open modals or mobile drawer on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setIsAddModalOpen(false);
      setEditingTransaction(null);
      setCategoryModalMode('closed');
      setEditingCategory(null);
      setAccountModalMode('closed');
      setEditingAccount(null);
      setSyncingAccount(null);
      setIsCycleModalOpen(false);
      setIsProfileModalOpen(false);
      setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  const openProfileModal = () => {
    setProfileFullName(userFullName);
    setProfileCycleDay(activeCycle.startDay);
    setProfileDefaultAccId(defaultAccountId ?? accounts[0]?.id ?? '');
    setIsProfileModalOpen(true);
    setMobileMenuOpen(false);
  };

  const openCreateCategoryModal = () => {
    setEditingCategory(null);
    setCatNameInput('');
    setCatAllocationInput('');
    setCatColorInput(COLOR_SWATCHES[categories.length % COLOR_SWATCHES.length]);
    setConfirmDeleteCategory(false);
    setCategoryModalMode('create');
  };

  const openEditCategoryModal = (cat: BudgetCategory) => {
    setEditingCategory(cat);
    setCatNameInput(cat.name);
    setCatAllocationInput(String(cat.allocatedAmount));
    setCatColorInput(cat.color || '#0071E3');
    setConfirmDeleteCategory(false);
    setCategoryModalMode('edit');
  };

  const openCreateAccountModal = () => {
    setEditingAccount(null);
    setAccNameInput('');
    setAccTypeInput('credit');
    setAccMaskInput('');
    setAccBalanceInput('0');
    setConfirmDeleteAccount(false);
    setAccountModalMode('create');
  };

  const openEditAccountModal = (acc: Account) => {
    setEditingAccount(acc);
    setAccNameInput(acc.name);
    setAccTypeInput(acc.type);
    setAccMaskInput(
      acc.accountMask && acc.accountMask !== '••••' ? acc.accountMask : ''
    );
    setAccBalanceInput(String(acc.balance));
    setConfirmDeleteAccount(false);
    setAccountModalMode('edit');
  };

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

  const openEditTransactionModal = (txn: Transaction) => {
    setEditingTransaction(txn);
    setEditTxnMerchant(txn.merchantName);
    setEditTxnCategoryId(txn.categoryId ?? '');
    setEditTxnAccountId(txn.accountId);
    setEditTxnAmount(String(txn.amount));
    setEditTxnDate(txn.date);
    setEditTxnNote(txn.note ?? '');
  };

  const handleUpdateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransaction) return;
    const parsedAmount = parseFloat(editTxnAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return;

    setIsSubmitting(true);
    try {
      await updateTransactionAction({
        transactionId: editingTransaction.id,
        merchantName: editTxnMerchant.trim(),
        categoryId:
          editingTransaction.transactionType === 'transfer'
            ? null
            : editTxnCategoryId || null,
        accountId: editTxnAccountId || editingTransaction.accountId,
        amount: parsedAmount,
        date: editTxnDate || editingTransaction.date,
        note: editTxnNote.trim() || null,
      });
      router.refresh();
      setEditingTransaction(null);
      setSyncBanner(
        `Updated "${editTxnMerchant.trim() || editingTransaction.merchantName}" (${formatCurrency(parsedAmount)}) and reconciled balances.`
      );
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to update transaction.'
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

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = catNameInput.trim();
    if (!trimmedName) return;
    const parsedAllocation =
      catAllocationInput.trim() === '' ? 0 : parseFloat(catAllocationInput);
    if (isNaN(parsedAllocation) || parsedAllocation < 0) return;

    setIsSubmitting(true);
    try {
      if (categoryModalMode === 'create') {
        await createCategoryAction({
          name: trimmedName,
          allocatedLimit: parsedAllocation,
          color: catColorInput,
        });
        setSyncBanner(
          `Added "${trimmedName}" category (${formatCurrency(parsedAllocation)}/cycle).`
        );
      } else if (editingCategory) {
        await updateCategoryAction({
          categoryId: editingCategory.id,
          name: trimmedName,
          allocatedLimit: parsedAllocation,
          color: catColorInput,
        });
        if (selectedCategory === editingCategory.name) {
          setSelectedCategory(trimmedName);
        }
        setSyncBanner(
          `Updated "${trimmedName}" (${formatCurrency(parsedAllocation)}/cycle).`
        );
      }
      router.refresh();
      setCategoryModalMode('closed');
      setEditingCategory(null);
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to save category.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!editingCategory) return;
    setIsSubmitting(true);
    try {
      await deleteCategoryAction(editingCategory.id);
      if (selectedCategory === editingCategory.name) {
        setSelectedCategory('All');
      }
      router.refresh();
      setSyncBanner(
        `Deleted "${editingCategory.name}". Past transactions remain as Uncategorized.`
      );
      setCategoryModalMode('closed');
      setEditingCategory(null);
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to delete category.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = accNameInput.trim();
    if (!trimmedName) return;
    const parsedBalance =
      accBalanceInput.trim() === '' ? 0 : parseFloat(accBalanceInput);
    if (isNaN(parsedBalance)) return;

    setIsSubmitting(true);
    try {
      if (accountModalMode === 'create') {
        await createAccountAction({
          name: trimmedName,
          type: accTypeInput,
          currentBalance: parsedBalance,
          mask: accMaskInput.trim() || null,
        });
        setSyncBanner(`Added "${trimmedName}" account.`);
      } else if (editingAccount) {
        await updateAccountAction({
          accountId: editingAccount.id,
          name: trimmedName,
          type: accTypeInput,
          currentBalance: parsedBalance,
          mask: accMaskInput.trim() || null,
        });
        setSyncBanner(`Updated "${trimmedName}" account details.`);
      }
      router.refresh();
      setAccountModalMode('closed');
      setEditingAccount(null);
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to save account.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!editingAccount) return;
    setIsSubmitting(true);
    try {
      await deleteAccountAction(editingAccount.id);
      router.refresh();
      setSyncBanner(`Deleted "${editingAccount.name}" account.`);
      setAccountModalMode('closed');
      setEditingAccount(null);
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to delete account.'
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await updateProfileAction({
        fullName: profileFullName,
        budgetCycleStartDay: profileCycleDay,
        defaultAccountId: profileDefaultAccId || null,
      });
      router.refresh();
      setIsProfileModalOpen(false);
      setSyncBanner('Updated your profile and budget preferences.');
    } catch (err: unknown) {
      setSyncBanner(
        err instanceof Error ? err.message : 'Failed to update profile.'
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
  const editingAccountTxnCount = editingAccount
    ? transactions.filter((t) => t.accountId === editingAccount.id).length
    : 0;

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
          <NavLink
            href="/quick-add"
            icon={<Zap className="h-3.5 w-3.5" />}
            className="inline-flex items-center gap-1 rounded-full bg-[#0071E3] px-3 py-1.5 text-xs font-medium text-white shadow-xs"
          >
            Quick Add
          </NavLink>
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

      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[2px] lg:hidden animate-fade-in"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 left-0 bottom-0 h-[100dvh] z-50 flex w-72 flex-col overflow-y-auto overscroll-contain border-r border-black/[0.06] bg-white/95 lg:bg-white/75 backdrop-blur-2xl shadow-2xl lg:shadow-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:w-64 lg:z-20 ${
          mobileMenuOpen
            ? 'translate-x-0'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-5 border-b border-black/[0.05] lg:border-b-0">
          <button
            type="button"
            onClick={openProfileModal}
            className="flex items-center gap-3 text-left group min-w-0"
            title="Edit profile & preferences"
          >
            <Image
              src="/logo.png"
              alt="Spendline logo"
              width={36}
              height={36}
              priority
              className="h-9 w-9 shrink-0 rounded-xl shadow-xs object-cover"
            />
            <div className="min-w-0">
              <div className="font-semibold tracking-tight text-[#1D1D1F] leading-none group-hover:text-[#0071E3] transition-colors truncate">
                {userFullName || 'Smart Budget'}
              </div>
              <span className="text-[11px] font-medium text-[#86868B] truncate max-w-[140px] block mt-0.5">
                {userEmail}
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06] hover:text-[#1D1D1F] lg:hidden transition-colors shrink-0"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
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

          <div className="pt-3 space-y-1">
            <NavLink
              href="/quick-add"
              icon={<Zap className="h-4 w-4 shrink-0" />}
              className="flex w-full items-center gap-3 rounded-2xl border border-[#0071E3]/20 bg-[#0071E3]/[0.06] px-3.5 py-2.5 text-sm font-medium text-[#0071E3] hover:bg-[#0071E3]/[0.12] transition-all"
            >
              Quick Add
            </NavLink>

            <button
              type="button"
              onClick={openProfileModal}
              className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-[#1D1D1F]/80 hover:bg-black/[0.04] hover:text-[#1D1D1F] active:scale-[0.98] transition-all"
            >
              <Settings className="h-4 w-4 shrink-0 text-[#86868B]" />
              <span>Profile & Settings</span>
            </button>
          </div>
        </nav>

        <div className="p-4 space-y-3 shrink-0">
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
                {userFullName ? `${userFullName}'s Summary` : 'Financial Summary'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openProfileModal}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-2 text-xs font-medium text-[#1D1D1F] shadow-2xs hover:bg-white active:scale-[0.98] transition-all"
                title="Profile & Settings"
              >
                <Settings className="h-3.5 w-3.5 text-[#86868B]" />
                Settings
              </button>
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
              <NavLink
                href="/quick-add"
                icon={<Zap className="h-3.5 w-3.5 text-[#0071E3]" />}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/90 px-4 py-2 text-xs font-medium text-[#1D1D1F] shadow-2xs hover:bg-white active:scale-[0.98] transition-all"
              >
                Quick Add
              </NavLink>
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
            <div className="flex items-center justify-between rounded-2xl border border-[#0071E3]/20 bg-white/90 backdrop-blur-xl px-4 py-3 text-xs font-medium text-[#1D1D1F] shadow-sm animate-slide-down">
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
                  onOpenAddAccount={openCreateAccountModal}
                  onOpenEditAccount={openEditAccountModal}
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
                      onOpenAdjustModal={openEditCategoryModal}
                      onOpenAddCategory={openCreateCategoryModal}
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
                      onOpenEditTransaction={openEditTransactionModal}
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
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-txn-title"
        >
          <div className="w-full max-w-md rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl animate-modal-in">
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

      {/* Edit Transaction Modal */}
      {editingTransaction && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingTransaction(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-txn-title"
        >
          <div className="w-full max-w-md rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl animate-modal-in">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3.5">
              <h3
                id="edit-txn-title"
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                Edit{' '}
                {editingTransaction.transactionType === 'transfer'
                  ? 'Transfer'
                  : editingTransaction.transactionType === 'refund'
                    ? 'Refund'
                    : 'Transaction'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTransaction(null)}
                className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06] hover:text-[#1D1D1F]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateTransaction} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  {editingTransaction.transactionType === 'transfer'
                    ? 'Label'
                    : 'Merchant Name'}
                </label>
                <input
                  type="text"
                  required
                  value={editTxnMerchant}
                  onChange={(e) => setEditTxnMerchant(e.target.value)}
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
              </div>

              {editingTransaction.transactionType !== 'transfer' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                      Account
                    </label>
                    <select
                      value={editTxnAccountId}
                      onChange={(e) => setEditTxnAccountId(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                      Category Bucket
                    </label>
                    <select
                      value={editTxnCategoryId}
                      onChange={(e) => setEditTxnCategoryId(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                    >
                      <option value="">Uncategorized</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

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
                    value={editTxnAmount}
                    onChange={(e) => setEditTxnAmount(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    value={editTxnDate}
                    onChange={(e) => setEditTxnDate(e.target.value)}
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
                  value={editTxnNote}
                  onChange={(e) => setEditTxnNote(e.target.value)}
                  placeholder="Optional details..."
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingTransaction(null)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0077ED] disabled:opacity-60"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit / Delete Budget Category Modal */}
      {categoryModalMode !== 'closed' && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setCategoryModalMode('closed');
              setEditingCategory(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl animate-modal-in">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3.5">
              <h3
                id="category-modal-title"
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                {categoryModalMode === 'create'
                  ? 'Add Budget Category'
                  : `Edit ${editingCategory?.name}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCategoryModalMode('closed');
                  setEditingCategory(null);
                }}
                className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={catNameInput}
                  onChange={(e) => setCatNameInput(e.target.value)}
                  placeholder="e.g., Groceries, Coffee, Gym"
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Cycle Budget Limit ($)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={catAllocationInput}
                  onChange={(e) => setCatAllocationInput(e.target.value)}
                  placeholder="e.g., 400"
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
                {categoryModalMode === 'edit' && editingCategory && (
                  <p className="mt-1.5 text-xs text-[#86868B]">
                    Spent this cycle:{' '}
                    {formatCurrency(editingCategory.spentAmount)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-2">
                  Accent Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setCatColorInput(swatch)}
                      className={`h-7 w-7 rounded-full transition-transform ${
                        catColorInput === swatch
                          ? 'ring-2 ring-offset-2 ring-[#1D1D1F] scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch }}
                      aria-label={`Select color ${swatch}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryModalMode('closed');
                    setEditingCategory(null);
                  }}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0077ED] disabled:opacity-60"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : categoryModalMode === 'create'
                      ? 'Add Category'
                      : 'Save Changes'}
                </button>
              </div>
            </form>

            {categoryModalMode === 'edit' &&
              editingCategory &&
              categories.length > 1 && (
                <div className="mt-5 border-t border-black/[0.06] pt-4">
                  {!confirmDeleteCategory ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteCategory(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete this category
                    </button>
                  ) : (
                    <div className="rounded-2xl bg-rose-50 p-3 space-y-2.5 animate-slide-up">
                      <p className="text-xs text-rose-800 leading-relaxed">
                        Delete <strong>{editingCategory.name}</strong>? Existing
                        transactions will be kept as Uncategorized.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={handleDeleteCategory}
                          className="rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                        >
                          {isSubmitting ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCategory(false)}
                          className="rounded-full px-3 py-1.5 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>
        </div>
      )}

      {/* Add / Edit / Delete Bank Account Modal */}
      {accountModalMode !== 'closed' && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setAccountModalMode('closed');
              setEditingAccount(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl animate-modal-in">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3.5">
              <h3
                id="account-modal-title"
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                {accountModalMode === 'create'
                  ? 'Add Bank Account or Card'
                  : `Edit ${editingAccount?.name}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setAccountModalMode('closed');
                  setEditingAccount(null);
                }}
                className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Account Name
                </label>
                <input
                  type="text"
                  required
                  value={accNameInput}
                  onChange={(e) => setAccNameInput(e.target.value)}
                  placeholder="e.g., Chase Sapphire, BofA Checking"
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                    Account Type
                  </label>
                  <select
                    value={accTypeInput}
                    onChange={(e) =>
                      setAccTypeInput(e.target.value as AccountType)
                    }
                    className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                  >
                    <option value="depository">Checking / Debit</option>
                    <option value="credit">Credit Card</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                    Last 4 Digits
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={accMaskInput}
                    onChange={(e) =>
                      setAccMaskInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="4242"
                    className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  {accTypeInput === 'credit'
                    ? 'Current Balance Owed ($)'
                    : 'Current Available Balance ($)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={accBalanceInput}
                  onChange={(e) => setAccBalanceInput(e.target.value)}
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAccountModalMode('closed');
                    setEditingAccount(null);
                  }}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0077ED] disabled:opacity-60"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : accountModalMode === 'create'
                      ? 'Add Account'
                      : 'Save Changes'}
                </button>
              </div>
            </form>

            {accountModalMode === 'edit' &&
              editingAccount &&
              accounts.length > 1 && (
                <div className="mt-5 border-t border-black/[0.06] pt-4">
                  {!confirmDeleteAccount ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAccount(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete this account
                    </button>
                  ) : (
                    <div className="rounded-2xl bg-rose-50 p-3 space-y-2.5 animate-slide-up">
                      <p className="text-xs text-rose-800 leading-relaxed">
                        Delete <strong>{editingAccount.name}</strong>?
                        {editingAccountTxnCount > 0
                          ? ` This will also remove ${editingAccountTxnCount} logged transaction${editingAccountTxnCount === 1 ? '' : 's'} on this account.`
                          : ' This action cannot be undone.'}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={handleDeleteAccount}
                          className="rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                        >
                          {isSubmitting ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAccount(false)}
                          className="rounded-full px-3 py-1.5 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>
        </div>
      )}

      {/* Manual Account Balance Sync Modal */}
      {syncingAccount && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSyncingAccount(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sync-balance-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl animate-modal-in">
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
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCycleModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cycle-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl animate-modal-in">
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

      {/* Profile & Settings Modal */}
      {isProfileModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsProfileModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
        >
          <div className="w-full max-w-md rounded-3xl border border-black/[0.08] bg-white/95 p-6 shadow-2xl backdrop-blur-xl animate-modal-in">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3.5">
              <h3
                id="profile-modal-title"
                className="text-base font-semibold tracking-tight text-[#1D1D1F]"
              >
                Profile & Settings
              </h3>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  value={profileFullName}
                  onChange={(e) => setProfileFullName(e.target.value)}
                  placeholder="e.g., Kush"
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Account Email
                </label>
                <input
                  type="email"
                  disabled
                  value={userEmail}
                  className="w-full rounded-2xl border border-black/[0.06] bg-[#F5F5F7]/70 px-3.5 py-2.5 text-sm text-[#86868B] cursor-not-allowed"
                />
              </div>

              {accounts.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                    Default Quick-Add Account
                  </label>
                  <select
                    value={profileDefaultAccId}
                    onChange={(e) => setProfileDefaultAccId(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} (
                        {acc.type === 'credit' ? 'Credit Card' : 'Checking'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                  Monthly Budget Reset Day
                </label>
                <select
                  value={profileCycleDay}
                  onChange={(e) => setProfileCycleDay(Number(e.target.value))}
                  className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                    <option key={day} value={day}>
                      {formatOrdinalDay(day)} of each month
                      {day === 1 ? ' (Calendar Month)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0077ED] disabled:opacity-60"
                >
                  {isSubmitting ? 'Saving...' : 'Save Preferences'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
