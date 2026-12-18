'use client';

import React, { useMemo, useState } from 'react';
import {
  Receipt,
  Plus,
  Search,
  ArrowLeftRight,
  RotateCcw,
  Trash2,
  Pencil,
} from 'lucide-react';
import {
  Account,
  Transaction,
  BudgetCategory,
  CATEGORY_COLORS,
  formatCurrency,
  formatDate,
} from '@/types/budget';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export function RecentTransactionsSection({
  transactions,
  categories,
  accounts,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  onOpenAddTransaction,
  onOpenEditTransaction,
  onMoveTransactionAccount,
  onDeleteTransaction,
  isMutating,
}: {
  transactions: Transaction[];
  categories: BudgetCategory[];
  accounts: Account[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenAddTransaction: () => void;
  onOpenEditTransaction: (txn: Transaction) => void;
  onMoveTransactionAccount: (txn: Transaction, newAccountId: string) => void;
  onDeleteTransaction: (txn: Transaction) => void;
  isMutating: boolean;
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((txn) => {
      const matchesCategory =
        selectedCategory === 'All' || txn.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        txn.merchantName.toLowerCase().includes(q) ||
        txn.category.toLowerCase().includes(q) ||
        txn.accountName.toLowerCase().includes(q) ||
        (txn.note?.toLowerCase().includes(q) ?? false);
      return matchesCategory && matchesSearch;
    });
  }, [transactions, selectedCategory, searchQuery]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 border-b border-black/[0.05] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#0071E3]" />
            <CardTitle className="text-base">Recent Transactions</CardTitle>
          </div>
          <CardDescription className="text-xs">
            Edit details or switch accounts anytime — balances reconcile automatically
          </CardDescription>
        </div>

        <button
          type="button"
          onClick={onOpenAddTransaction}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-black/80 active:scale-[0.98] transition-all self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          Log Entry
        </button>
      </CardHeader>

      <CardContent className="pt-4">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#86868B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search merchant, account, note..."
              aria-label="Search merchant, account, or category"
              className="w-full rounded-full border border-black/[0.06] bg-[#F5F5F7] py-1.5 pl-9 pr-3.5 text-xs text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#0071E3] focus:bg-white focus:outline-none transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {['All', ...categories.map((c) => c.name), 'Transfer'].map(
              (catName) => {
                const active = selectedCategory === catName;
                return (
                  <button
                    key={catName}
                    type="button"
                    onClick={() => onSelectCategory(catName)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-all duration-200 active:scale-95 ${
                      active
                        ? 'bg-[#1D1D1F] text-white shadow-2xs'
                        : 'bg-[#F5F5F7] text-[#86868B] hover:bg-black/[0.06] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {catName}
                  </button>
                );
              }
            )}
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[115px]">Date</TableHead>
              <TableHead>Merchant & Account</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="w-[84px] text-right">{''}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTransactions.length === 0 ? (
              <TableRow>
                <TableCell className="py-8 text-center text-[#86868B]">
                  No matching transactions found.
                </TableCell>
                <TableCell>{''}</TableCell>
                <TableCell>{''}</TableCell>
                <TableCell>{''}</TableCell>
                <TableCell>{''}</TableCell>
              </TableRow>
            ) : (
              filteredTransactions.map((txn) => {
                const isRefund = txn.transactionType === 'refund';
                const isTransfer = txn.transactionType === 'transfer';
                const matchedCat = categories.find(
                  (c) => c.id === txn.categoryId || c.name === txn.category
                );
                const dotColor =
                  matchedCat?.color || CATEGORY_COLORS[txn.category] || '#0071E3';
                const canMoveAccount = !isTransfer && accounts.length > 1;
                const isConfirmingDelete = confirmDeleteId === txn.id;

                return (
                  <TableRow key={txn.id} className="group">
                    <TableCell className="text-xs font-medium text-[#86868B] whitespace-nowrap">
                      {formatDate(txn.date)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-[#1D1D1F]">
                        {txn.merchantName}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#86868B]">
                        {isTransfer ? (
                          <span className="inline-flex items-center gap-1">
                            <ArrowLeftRight className="h-3 w-3 text-[#0071E3]" />
                            {txn.accountName} →{' '}
                            {txn.transferToAccountName ?? 'Account'}
                          </span>
                        ) : canMoveAccount ? (
                          <label className="inline-flex items-center gap-1">
                            <span className="sr-only">
                              Switch account for {txn.merchantName}
                            </span>
                            <select
                              aria-label={`Account for ${txn.merchantName}`}
                              disabled={isMutating}
                              value={txn.accountId}
                              onChange={(e) =>
                                onMoveTransactionAccount(txn, e.target.value)
                              }
                              className="rounded-lg border border-black/[0.06] bg-[#F5F5F7] px-1.5 py-0.5 text-[11px] font-medium text-[#1D1D1F] hover:border-black/[0.15] focus:border-[#0071E3] focus:outline-none cursor-pointer"
                            >
                              {accounts.map((acc) => (
                                <option key={acc.id} value={acc.id}>
                                  {acc.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <span>{txn.accountName}</span>
                        )}
                        {txn.note && (
                          <span className="truncate max-w-[160px] text-[#86868B]/80">
                            · {txn.note}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {isTransfer ? (
                        <Badge variant="secondary" className="gap-1">
                          <ArrowLeftRight className="h-3 w-3 text-[#86868B]" />
                          Transfer
                        </Badge>
                      ) : isRefund ? (
                        <Badge variant="success" className="gap-1">
                          <RotateCcw className="h-3 w-3" />
                          {txn.category} Refund
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="gap-1.5">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: dotColor }}
                          />
                          {txn.category}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell
                      className={`text-right font-semibold whitespace-nowrap tabular-nums ${
                        isRefund
                          ? 'text-emerald-600'
                          : isTransfer
                            ? 'text-[#86868B]'
                            : 'text-[#1D1D1F]'
                      }`}
                    >
                      {isRefund ? '+' : isTransfer ? '' : '-'}
                      {formatCurrency(txn.amount)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1 animate-fade-in">
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              onDeleteTransaction(txn);
                            }}
                            className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-700 disabled:opacity-60 transition-colors"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-full bg-[#F5F5F7] px-2 py-1 text-[11px] font-medium text-[#86868B] hover:text-[#1D1D1F] transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => onOpenEditTransaction(txn)}
                            className="rounded-full p-1.5 text-[#86868B] opacity-75 hover:bg-black/[0.06] hover:text-[#1D1D1F] hover:opacity-100 transition-all"
                            title={`Edit ${txn.merchantName}`}
                            aria-label={`Edit ${txn.merchantName}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => setConfirmDeleteId(txn.id)}
                            className="rounded-full p-1.5 text-[#86868B] opacity-75 hover:bg-rose-500/10 hover:text-rose-600 hover:opacity-100 transition-all"
                            title="Delete transaction and reverse balance"
                            aria-label={`Delete ${txn.merchantName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
