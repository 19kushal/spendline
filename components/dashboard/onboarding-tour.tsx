'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  Wallet,
  CreditCard,
  PieChart,
  Plus,
  Trash2,
  Star,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Sparkles,
  Zap,
  Pencil,
  Settings,
  ArrowLeftRight,
  RotateCcw,
  Receipt,
} from 'lucide-react';
import type { AccountType } from '@/types/budget';
import { formatOrdinalDay } from '@/lib/billing-cycle';
import { completeOnboardingAction } from '@/app/actions/budget';

interface DraftAccount {
  tempId: string;
  name: string;
  type: AccountType;
  balance: string;
  mask: string;
}

interface DraftCategory {
  tempId: string;
  name: string;
  allocatedLimit: string;
  color: string;
}

const COLOR_PALETTE = [
  '#0071E3',
  '#FF9F0A',
  '#30B0C7',
  '#5E5CE6',
  '#BF5AF2',
  '#34C759',
  '#FF375F',
  '#FF6B35',
];

export function OnboardingTour({
  initialCycleStartDay,
  preferredAccountType,
}: {
  initialCycleStartDay: number;
  preferredAccountType: AccountType;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [demoMode, setDemoMode] = useState<'expense' | 'refund' | 'transfer'>(
    'expense'
  );
  const [cycleStartDay, setCycleStartDay] = useState<number>(
    initialCycleStartDay || 1
  );

  const [accounts, setAccounts] = useState<DraftAccount[]>([
    {
      tempId: 'acc-checking',
      name: 'Checking Account',
      type: 'depository',
      balance: '',
      mask: '',
    },
    {
      tempId: 'acc-credit',
      name: 'Credit Card',
      type: 'credit',
      balance: '',
      mask: '',
    },
  ]);

  const [defaultTempId, setDefaultTempId] = useState<string>(
    preferredAccountType === 'depository' ? 'acc-checking' : 'acc-credit'
  );

  const [categories, setCategories] = useState<DraftCategory[]>([
    { tempId: 'cat-1', name: 'Rent', allocatedLimit: '', color: '#0071E3' },
    { tempId: 'cat-2', name: 'Food', allocatedLimit: '', color: '#FF9F0A' },
    { tempId: 'cat-3', name: 'Utilities', allocatedLimit: '', color: '#30B0C7' },
    { tempId: 'cat-4', name: 'Transport', allocatedLimit: '', color: '#5E5CE6' },
    {
      tempId: 'cat-5',
      name: 'Entertainment',
      allocatedLimit: '',
      color: '#BF5AF2',
    },
  ]);

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const addAccountRow = () => {
    const newId = `acc-${Date.now()}`;
    setAccounts((prev) => [
      ...prev,
      {
        tempId: newId,
        name: '',
        type: 'credit',
        balance: '',
        mask: '',
      },
    ]);
  };

  const removeAccountRow = (tempId: string) => {
    if (accounts.length <= 1) return;
    const next = accounts.filter((a) => a.tempId !== tempId);
    setAccounts(next);
    if (defaultTempId === tempId && next[0]) {
      setDefaultTempId(next[0].tempId);
    }
  };

  const updateAccount = (
    tempId: string,
    patch: Partial<Omit<DraftAccount, 'tempId'>>
  ) => {
    setAccounts((prev) =>
      prev.map((a) => (a.tempId === tempId ? { ...a, ...patch } : a))
    );
  };

  const addCategoryRow = () => {
    const nextColor = COLOR_PALETTE[categories.length % COLOR_PALETTE.length];
    setCategories((prev) => [
      ...prev,
      {
        tempId: `cat-${Date.now()}`,
        name: '',
        allocatedLimit: '',
        color: nextColor,
      },
    ]);
  };

  const removeCategoryRow = (tempId: string) => {
    if (categories.length <= 1) return;
    setCategories((prev) => prev.filter((c) => c.tempId !== tempId));
  };

  const updateCategory = (
    tempId: string,
    patch: Partial<Omit<DraftCategory, 'tempId'>>
  ) => {
    setCategories((prev) =>
      prev.map((c) => (c.tempId === tempId ? { ...c, ...patch } : c))
    );
  };

  const validateStep2 = (): boolean => {
    const validAccounts = accounts.filter((a) => a.name.trim().length > 0);
    if (validAccounts.length === 0) {
      setErrorMsg('Add at least one account with a name to continue.');
      return false;
    }
    for (const acc of validAccounts) {
      if (acc.balance.trim() !== '' && isNaN(parseFloat(acc.balance))) {
        setErrorMsg(`Enter a valid numeric balance for "${acc.name}".`);
        return false;
      }
    }
    setErrorMsg(null);
    return true;
  };

  const handleFinish = async () => {
    const cleanAccounts = accounts
      .filter((a) => a.name.trim().length > 0)
      .map((a) => ({
        tempId: a.tempId,
        name: a.name.trim(),
        type: a.type,
        currentBalance: a.balance.trim() === '' ? 0 : parseFloat(a.balance),
        mask: a.mask.trim().slice(-4) || null,
      }));

    if (cleanAccounts.length === 0) {
      setErrorMsg('Please add at least one account.');
      setStep(2);
      return;
    }

    const cleanCategories = categories
      .filter((c) => c.name.trim().length > 0)
      .map((c) => ({
        name: c.name.trim(),
        allocatedLimit:
          c.allocatedLimit.trim() === ''
            ? 0
            : Math.max(0, parseFloat(c.allocatedLimit) || 0),
        color: c.color,
      }));

    if (cleanCategories.length === 0) {
      setErrorMsg('Please keep at least one budget category.');
      return;
    }

    const resolvedDefaultTempId = cleanAccounts.some(
      (a) => a.tempId === defaultTempId
    )
      ? defaultTempId
      : cleanAccounts[0].tempId;

    setErrorMsg(null);
    setIsSaving(true);
    try {
      await completeOnboardingAction({
        budgetCycleStartDay: cycleStartDay,
        defaultAccountTempId: resolvedDefaultTempId,
        accounts: cleanAccounts,
        categories: cleanCategories,
      });
      router.refresh();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save your setup.'
      );
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-3xl border border-black/[0.06] bg-white/95 backdrop-blur-xl p-6 sm:p-8 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.06)]">
        {/* Progress Header */}
        <div className="flex items-center justify-between gap-4 border-b border-black/[0.05] pb-5">
          <div className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt="Spendline logo"
              width={36}
              height={36}
              priority
              className="h-9 w-9 rounded-xl shadow-xs object-cover"
            />
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F]">
                Welcome to Smart Budget
              </h2>
              <p className="text-xs text-[#86868B]">
                Step {step} of 4 · Set up your real numbers (no fake data)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5" aria-label="Setup progress">
            {[1, 2, 3, 4].map((idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === step
                    ? 'w-7 bg-[#0071E3]'
                    : idx < step
                      ? 'w-2 bg-emerald-500'
                      : 'w-2 bg-black/[0.1]'
                }`}
              />
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: Billing Cycle */}
        {step === 1 && (
          <div key="step-1" className="mt-6 space-y-5 animate-slide-up">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0071E3]">
                <CalendarDays className="h-3.5 w-3.5" />
                Billing Cycle
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-[#1D1D1F]">
                When does your monthly budget reset?
              </h3>
              <p className="text-sm text-[#86868B]">
                Pick the 1st for a standard calendar month, or match your
                payday / credit card statement date. You can change this anytime.
              </p>
            </div>

            <div className="rounded-2xl border border-black/[0.06] bg-[#F5F5F7]/70 p-4 space-y-3">
              <label
                htmlFor="onboarding-cycle-day"
                className="block text-xs font-medium text-[#1D1D1F]"
              >
                Monthly Reset Day
              </label>
              <select
                id="onboarding-cycle-day"
                value={cycleStartDay}
                onChange={(e) => setCycleStartDay(Number(e.target.value))}
                className="w-full rounded-2xl border border-black/[0.08] bg-white px-4 py-3 text-sm font-medium text-[#1D1D1F] focus:border-[#0071E3] focus:outline-none"
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>
                    {formatOrdinalDay(day)} of each month
                    {day === 1 ? ' (Calendar Month)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-full bg-[#0071E3] px-6 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-[#0077ED] active:scale-[0.98] transition-all"
              >
                Next: Your Accounts
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Accounts & Quick-Add Default */}
        {step === 2 && (
          <div key="step-2" className="mt-6 space-y-5 animate-slide-up">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0071E3]">
                <Wallet className="h-3.5 w-3.5" />
                Accounts & Quick-Add Default
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-[#1D1D1F]">
                Add your real accounts
              </h3>
              <p className="text-sm text-[#86868B]">
                Enter your current balances (leave blank for $0.00) and star the
                account you use most often for 1-tap Quick Add.
              </p>
            </div>

            <div className="space-y-3">
              {accounts.map((acc) => {
                const isDefault = defaultTempId === acc.tempId;
                return (
                  <div
                    key={acc.tempId}
                    className={`rounded-2xl border p-4 transition-all ${
                      isDefault
                        ? 'border-[#0071E3]/40 bg-[#0071E3]/[0.03]'
                        : 'border-black/[0.06] bg-[#F5F5F7]/60'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-medium text-[#86868B] mb-1">
                          Account Name
                        </label>
                        <input
                          type="text"
                          value={acc.name}
                          onChange={(e) =>
                            updateAccount(acc.tempId, { name: e.target.value })
                          }
                          placeholder="e.g., Chase Sapphire"
                          className="w-full rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-xs font-medium text-[#1D1D1F] focus:border-[#0071E3] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-[#86868B] mb-1">
                          Type
                        </label>
                        <select
                          value={acc.type}
                          onChange={(e) =>
                            updateAccount(acc.tempId, {
                              type: e.target.value as AccountType,
                            })
                          }
                          className="w-full rounded-xl border border-black/[0.08] bg-white px-2.5 py-2 text-xs font-medium text-[#1D1D1F] focus:border-[#0071E3] focus:outline-none"
                        >
                          <option value="credit">Credit Card</option>
                          <option value="depository">Checking / Cash</option>
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-[#86868B] mb-1">
                          Balance ($)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={acc.balance}
                          onChange={(e) =>
                            updateAccount(acc.tempId, {
                              balance: e.target.value,
                            })
                          }
                          placeholder="0.00"
                          className="w-full rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-xs font-medium text-[#1D1D1F] tabular-nums focus:border-[#0071E3] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-[#86868B] mb-1">
                          Last 4
                        </label>
                        <input
                          type="text"
                          maxLength={4}
                          value={acc.mask}
                          onChange={(e) =>
                            updateAccount(acc.tempId, {
                              mask: e.target.value.replace(/[^0-9]/g, ''),
                            })
                          }
                          placeholder="1234"
                          className="w-full rounded-xl border border-black/[0.08] bg-white px-2.5 py-2 text-xs font-medium text-[#1D1D1F] tabular-nums focus:border-[#0071E3] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between pt-2.5 border-t border-black/[0.05]">
                      <button
                        type="button"
                        onClick={() => setDefaultTempId(acc.tempId)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-all ${
                          isDefault
                            ? 'bg-[#1D1D1F] text-white'
                            : 'bg-white text-[#86868B] border border-black/[0.08] hover:text-[#1D1D1F]'
                        }`}
                      >
                        <Star
                          className={`h-3 w-3 ${isDefault ? 'fill-current' : ''}`}
                        />
                        {isDefault
                          ? 'Quick-Add Default'
                          : 'Set as Quick-Add Default'}
                      </button>

                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#86868B]">
                          {acc.type === 'credit' ? (
                            <CreditCard className="h-3 w-3" />
                          ) : (
                            <Wallet className="h-3 w-3" />
                          )}
                          {acc.type === 'credit' ? 'Debt' : 'Cash'}
                        </span>
                        {accounts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeAccountRow(acc.tempId)}
                            className="rounded-full p-1 text-[#86868B] hover:bg-rose-500/10 hover:text-rose-600 transition-colors"
                            aria-label="Remove account"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={addAccountRow}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-black/[0.15] py-2.5 text-xs font-medium text-[#86868B] hover:border-[#0071E3] hover:text-[#0071E3] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Another Account
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep(1);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05] hover:text-[#1D1D1F]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep2()) setStep(3);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[#0071E3] px-6 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-[#0077ED] active:scale-[0.98] transition-all"
              >
                Next: Budget Categories
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Categories & Monthly Limits */}
        {step === 3 && (
          <div key="step-3" className="mt-6 space-y-5 animate-slide-up">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0071E3]">
                <PieChart className="h-3.5 w-3.5" />
                Monthly Categories
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-[#1D1D1F]">
                Customize your budget buckets
              </h3>
              <p className="text-sm text-[#86868B]">
                Keep, rename, or remove categories and enter your target monthly
                limit for each. You can adjust limits anytime later.
              </p>
            </div>

            <div className="space-y-2.5">
              {categories.map((cat) => (
                <div
                  key={cat.tempId}
                  className="flex items-center gap-2.5 rounded-2xl border border-black/[0.06] bg-[#F5F5F7]/60 px-3.5 py-2.5"
                >
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) =>
                      updateCategory(cat.tempId, { name: e.target.value })
                    }
                    placeholder="Category name"
                    className="flex-1 rounded-xl border border-black/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-[#1D1D1F] focus:border-[#0071E3] focus:outline-none"
                  />
                  <div className="relative w-28">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[#86868B]">
                      $
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={cat.allocatedLimit}
                      onChange={(e) =>
                        updateCategory(cat.tempId, {
                          allocatedLimit: e.target.value,
                        })
                      }
                      placeholder="Limit"
                      className="w-full rounded-xl border border-black/[0.08] bg-white py-1.5 pl-6 pr-2.5 text-xs font-medium text-[#1D1D1F] tabular-nums focus:border-[#0071E3] focus:outline-none"
                    />
                  </div>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeCategoryRow(cat.tempId)}
                      className="rounded-full p-1.5 text-[#86868B] hover:bg-rose-500/10 hover:text-rose-600 transition-colors"
                      aria-label={`Remove ${cat.name || 'category'}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={addCategoryRow}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-black/[0.15] py-2.5 text-xs font-medium text-[#86868B] hover:border-[#0071E3] hover:text-[#0071E3] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Category
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setErrorMsg(null);
                  setStep(2);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05] hover:text-[#1D1D1F]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  const hasValidCat = categories.some(
                    (c) => c.name.trim().length > 0
                  );
                  if (!hasValidCat) {
                    setErrorMsg('Please keep at least one budget category.');
                    return;
                  }
                  setErrorMsg(null);
                  setStep(4);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[#0071E3] px-6 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-[#0077ED] active:scale-[0.98] transition-all"
              >
                Next: Quick Tour
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Interactive Visual Guide */}
        {step === 4 && (
          <div key="step-4" className="mt-6 space-y-5 animate-slide-up">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0071E3]">
                <Sparkles className="h-3.5 w-3.5" />
                Interactive Guide
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-[#1D1D1F]">
                See how each entry updates your money
              </h3>
              <p className="text-sm text-[#86868B]">
                Tap a mode below to preview how Expense, Refund, and Transfer
                affect your balances and monthly budget.
              </p>
            </div>

            {/* Interactive Mode Toggle */}
            <div className="rounded-3xl border border-black/[0.06] bg-[#F5F5F7]/70 p-4 space-y-4">
              <div className="grid grid-cols-3 rounded-full bg-white p-1 border border-black/[0.06] shadow-2xs">
                {(
                  [
                    { id: 'expense', label: 'Expense $50', icon: Receipt },
                    { id: 'refund', label: 'Refund $30', icon: RotateCcw },
                    {
                      id: 'transfer',
                      label: 'Transfer $200',
                      icon: ArrowLeftRight,
                    },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = demoMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setDemoMode(mode.id)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-full py-2 px-2 text-xs font-medium transition-all duration-200 active:scale-[0.98] ${
                        active
                          ? 'bg-[#1D1D1F] text-white shadow-xs'
                          : 'text-[#86868B] hover:text-[#1D1D1F]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Live Visual Preview Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Checking Card */}
                <div
                  className={`rounded-2xl border bg-white p-3.5 transition-all duration-300 ${
                    demoMode === 'transfer'
                      ? 'border-[#0071E3]/40 ring-2 ring-[#0071E3]/10'
                      : 'border-black/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-[#86868B]">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Wallet className="h-3 w-3 text-emerald-600" />
                      Checking
                    </span>
                    {demoMode === 'transfer' ? (
                      <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                        -$200
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#86868B]/70">
                        No change
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-lg font-semibold tracking-tight text-[#1D1D1F] tabular-nums transition-all">
                    {demoMode === 'transfer' ? '$1,800' : '$2,000'}
                  </div>
                  <div className="text-[10px] text-[#86868B]">
                    Available cash
                  </div>
                </div>

                {/* Credit Card */}
                <div
                  className={`rounded-2xl border bg-white p-3.5 transition-all duration-300 ${
                    demoMode === 'expense'
                      ? 'border-rose-400/50 ring-2 ring-rose-500/10'
                      : 'border-emerald-400/50 ring-2 ring-emerald-500/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-[#86868B]">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <CreditCard className="h-3 w-3 text-[#0071E3]" />
                      Credit Card
                    </span>
                    {demoMode === 'expense' && (
                      <span className="rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600">
                        +$50 debt
                      </span>
                    )}
                    {demoMode === 'refund' && (
                      <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        -$30 debt
                      </span>
                    )}
                    {demoMode === 'transfer' && (
                      <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        -$200 paid
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-lg font-semibold tracking-tight text-[#1D1D1F] tabular-nums transition-all">
                    {demoMode === 'expense'
                      ? '$450'
                      : demoMode === 'refund'
                        ? '$370'
                        : '$200'}
                  </div>
                  <div className="text-[10px] text-[#86868B]">
                    Current card balance
                  </div>
                </div>

                {/* Category Budget Bar */}
                <div
                  className={`rounded-2xl border bg-white p-3.5 transition-all duration-300 ${
                    demoMode === 'transfer'
                      ? 'border-black/[0.06]'
                      : demoMode === 'expense'
                        ? 'border-amber-400/50 ring-2 ring-amber-500/10'
                        : 'border-emerald-400/50 ring-2 ring-emerald-500/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-[#86868B]">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <PieChart className="h-3 w-3 text-[#FF9F0A]" />
                      Food Budget
                    </span>
                    {demoMode === 'expense' && (
                      <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                        +$50
                      </span>
                    )}
                    {demoMode === 'refund' && (
                      <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        -$30
                      </span>
                    )}
                    {demoMode === 'transfer' && (
                      <span className="rounded-full bg-[#F5F5F7] px-1.5 py-0.5 text-[10px] font-medium text-[#86868B]">
                        Excluded
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-sm font-semibold tracking-tight text-[#1D1D1F] tabular-nums">
                    {demoMode === 'expense'
                      ? '$200'
                      : demoMode === 'refund'
                        ? '$120'
                        : '$150'}{' '}
                    <span className="text-xs font-normal text-[#86868B]">
                      / $400
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F5F5F7]">
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width:
                          demoMode === 'expense'
                            ? '50%'
                            : demoMode === 'refund'
                              ? '30%'
                              : '37.5%',
                        backgroundColor:
                          demoMode === 'refund' ? '#34C759' : '#FF9F0A',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Explanation Line */}
              <p
                key={demoMode}
                className="text-xs text-[#1D1D1F]/80 leading-relaxed animate-fade-in"
              >
                {demoMode === 'expense' && (
                  <>
                    <strong>Expense:</strong> Everyday purchases. Adds to your
                    card balance (or subtracts from checking) and counts toward
                    your monthly category limit.
                  </>
                )}
                {demoMode === 'refund' && (
                  <>
                    <strong>Refund:</strong> Returns or friends paying you back.
                    Reduces card debt (or adds cash back) and frees up room in
                    that category&apos;s budget.
                  </>
                )}
                {demoMode === 'transfer' && (
                  <>
                    <strong>Transfer:</strong> Paying off your credit card from
                    checking. Updates both accounts at once without
                    double-counting your monthly spend.
                  </>
                )}
              </p>
            </div>

            {/* Quick Where-to-Find-It Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-black/[0.06] bg-white p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1D1D1F]">
                  <Zap className="h-3.5 w-3.5 text-[#0071E3]" />
                  Quick Add
                </div>
                <p className="mt-1 text-[11px] text-[#86868B] leading-relaxed">
                  Log in 2 taps on mobile, snap receipt photos, or log offline.
                </p>
              </div>
              <div className="rounded-2xl border border-black/[0.06] bg-white p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1D1D1F]">
                  <Pencil className="h-3.5 w-3.5 text-[#0071E3]" />
                  Edit Anything
                </div>
                <p className="mt-1 text-[11px] text-[#86868B] leading-relaxed">
                  Tap the pencil icon on any account, category, or transaction.
                </p>
              </div>
              <div className="rounded-2xl border border-black/[0.06] bg-white p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1D1D1F]">
                  <Settings className="h-3.5 w-3.5 text-[#0071E3]" />
                  Side Menu
                </div>
                <p className="mt-1 text-[11px] text-[#86868B] leading-relaxed">
                  Open Profile &amp; Settings anytime to adjust your cycle or
                  defaults.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setErrorMsg(null);
                  setStep(3);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[#86868B] hover:bg-black/[0.05] hover:text-[#1D1D1F]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 rounded-full bg-[#0071E3] px-6 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-[#0077ED] active:scale-[0.98] disabled:opacity-60 transition-all"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving Setup...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Finish Setup
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
