'use client';

import React from 'react';
import {
  Wallet,
  CreditCard,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Star,
  Plus,
  Pencil,
} from 'lucide-react';
import { Account, formatCurrency } from '@/types/budget';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export function AccountBalancesSection({
  accounts,
  totalRemainingBudget,
  totalSpent,
  defaultAccountId,
  onSetDefaultAccount,
  onOpenSyncBalance,
  onOpenAddAccount,
  onOpenEditAccount,
}: {
  accounts: Account[];
  totalRemainingBudget: number;
  totalSpent: number;
  defaultAccountId: string | null;
  onSetDefaultAccount: (accountId: string) => void;
  onOpenSyncBalance: (account: Account) => void;
  onOpenAddAccount: () => void;
  onOpenEditAccount: (account: Account) => void;
}) {
  const checkingBalance = accounts
    .filter((a) => a.type === 'depository')
    .reduce((sum, a) => sum + a.balance, 0);
  const creditBalance = accounts
    .filter((a) => a.type === 'credit')
    .reduce((sum, a) => sum + a.balance, 0);
  const netLiquidity = checkingBalance - creditBalance;

  const creditPct =
    checkingBalance > 0
      ? Math.min(100, Math.max(0, (creditBalance / checkingBalance) * 100))
      : 0;
  const remainingBudgetPct =
    checkingBalance > 0
      ? Math.min(
          Math.max(0, 100 - creditPct),
          Math.max(0, (totalRemainingBudget / checkingBalance) * 100)
        )
      : 0;
  const unallocatedBuffer = Math.max(
    0,
    checkingBalance - creditBalance - totalRemainingBudget
  );
  const bufferPct =
    checkingBalance > 0
      ? Math.max(0, 100 - creditPct - remainingBudgetPct)
      : 0;

  return (
    <section aria-labelledby="account-balances-heading" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2
            id="account-balances-heading"
            className="text-base font-semibold tracking-tight text-[#1D1D1F]"
          >
            Account Balances
          </h2>
          <p className="text-xs text-[#86868B]">
            Live liquidity, quick-add default & manual balance sync
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border border-black/[0.06] px-3.5 py-1.5 text-xs font-medium text-[#1D1D1F] shadow-2xs">
            <span
              className={`h-2 w-2 rounded-full ${
                netLiquidity >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            <span className="text-[#86868B]">Net Cash After Card Payoff:</span>
            <span className="font-semibold text-[#1D1D1F] tabular-nums">
              {formatCurrency(netLiquidity)}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenAddAccount}
            className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-white/90 px-3 py-1.5 text-xs font-medium text-[#1D1D1F] shadow-2xs hover:bg-white active:scale-[0.98] transition-all"
          >
            <Plus className="h-3.5 w-3.5 text-[#0071E3]" />
            Add Account
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {accounts.map((account) => {
          const isChecking = account.type === 'depository';
          const isDefault = account.id === defaultAccountId;

          return (
            <Card
              key={account.id}
              className="group relative overflow-hidden p-6 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.08)]"
            >
              <div
                className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-2xl transition-opacity duration-500 group-hover:opacity-35 ${
                  isChecking ? 'bg-emerald-400' : 'bg-[#0071E3]'
                }`}
              />

              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-sm font-medium text-[#86868B]">
                      {account.name}
                    </CardTitle>
                    {isDefault && (
                      <Badge variant="default" className="gap-1 text-[10px] py-0 px-2">
                        <Star className="h-2.5 w-2.5 fill-current" />
                        Quick-Add Default
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="text-xs text-[#86868B]/80">
                    {account.institution} •••• {account.accountMask ?? '••••'}
                  </CardDescription>
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-105 ${
                    isChecking
                      ? 'bg-emerald-500/10 text-emerald-600'
                      : 'bg-[#0071E3]/10 text-[#0071E3]'
                  }`}
                >
                  {isChecking ? (
                    <Wallet className="h-5 w-5" />
                  ) : (
                    <CreditCard className="h-5 w-5" />
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-baseline justify-between gap-2">
                <div className="text-3xl font-semibold tracking-tight text-[#1D1D1F] tabular-nums">
                  {formatCurrency(account.balance)}
                </div>
                <Badge variant={isChecking ? 'success' : 'secondary'}>
                  {isChecking ? (
                    <span className="inline-flex items-center gap-1">
                      <ArrowUpRight className="h-3.5 w-3.5" /> Available
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <ArrowDownRight className="h-3.5 w-3.5" /> Current Debt
                    </span>
                  )}
                </Badge>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-3.5 text-xs">
                <span className="text-[#86868B]">
                  {isChecking
                    ? `${formatCurrency(totalRemainingBudget)} reserved for cycle`
                    : `${formatCurrency(totalSpent)} cycle spend`}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {!isDefault && (
                    <button
                      type="button"
                      onClick={() => onSetDefaultAccount(account.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#86868B] hover:bg-black/[0.06] hover:text-[#1D1D1F] transition-colors"
                    >
                      <Star className="h-3 w-3" />
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenEditAccount(account)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#1D1D1F] hover:bg-black/[0.06] transition-colors"
                  >
                    <Pencil className="h-3 w-3 text-[#86868B]" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSyncBalance(account)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#1D1D1F] hover:bg-black/[0.06] transition-colors"
                  >
                    <RefreshCw className="h-3 w-3 text-[#0071E3]" />
                    Sync Balance
                  </button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {checkingBalance > 0 && (
        <Card className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
            <div className="text-xs font-medium text-[#1D1D1F]">
              Checking Liquidity Breakdown ({formatCurrency(checkingBalance)})
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#86868B]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0071E3]" />
                Card Payoff ({formatCurrency(creditBalance)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Remaining Budget ({formatCurrency(totalRemainingBudget)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                Unallocated Buffer ({formatCurrency(unallocatedBuffer)})
              </span>
            </div>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#F5F5F7] p-0.5 gap-1">
            {creditPct > 0 && (
              <div
                style={{ width: `${creditPct}%` }}
                className="h-full rounded-full bg-[#0071E3] transition-all duration-700 ease-out"
                title={`Credit Card Balance: ${formatCurrency(creditBalance)}`}
              />
            )}
            {remainingBudgetPct > 0 && (
              <div
                style={{ width: `${remainingBudgetPct}%` }}
                className="h-full rounded-full bg-emerald-500 transition-all duration-700 ease-out"
                title={`Remaining Budget Pool: ${formatCurrency(totalRemainingBudget)}`}
              />
            )}
            {bufferPct > 0 && (
              <div
                style={{ width: `${bufferPct}%` }}
                className="h-full rounded-full bg-slate-300 transition-all duration-700 ease-out"
                title={`Unallocated Cash Buffer: ${formatCurrency(unallocatedBuffer)}`}
              />
            )}
          </div>
        </Card>
      )}
    </section>
  );
}
