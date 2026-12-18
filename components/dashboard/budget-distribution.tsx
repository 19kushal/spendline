'use client';

import React from 'react';
import { PieChart, Pencil, CalendarDays, Plus } from 'lucide-react';
import {
  BudgetCategory,
  CATEGORY_COLORS,
  formatCurrency,
} from '@/types/budget';
import type { BillingCycleWindow } from '@/lib/billing-cycle';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

export function BudgetDistributionSection({
  categories,
  activeCycle,
  selectedCategory,
  onSelectCategory,
  onOpenAdjustModal,
  onOpenAddCategory,
  onOpenCycleModal,
}: {
  categories: BudgetCategory[];
  activeCycle: BillingCycleWindow;
  selectedCategory: string;
  onSelectCategory: (catName: string) => void;
  onOpenAdjustModal: (category: BudgetCategory) => void;
  onOpenAddCategory: () => void;
  onOpenCycleModal: () => void;
}) {
  const totalAllocated = categories.reduce(
    (sum, c) => sum + c.allocatedAmount,
    0
  );
  const totalSpent = categories.reduce((sum, c) => sum + c.spentAmount, 0);
  const totalRemaining = Math.max(0, totalAllocated - totalSpent);
  const overallPercentage =
    totalAllocated > 0
      ? Math.min(100, Math.round((totalSpent / totalAllocated) * 100))
      : 0;

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-black/[0.05] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <PieChart className="h-4 w-4 text-[#0071E3]" />
            <CardTitle className="text-base">Budget Distribution</CardTitle>
          </div>
          <CardDescription className="text-xs flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenCycleModal}
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2 py-0.5 text-[11px] font-medium text-[#1D1D1F] hover:bg-black/[0.06] transition-colors"
              title="Change billing cycle start day"
            >
              <CalendarDays className="h-3 w-3 text-[#0071E3]" />
              {activeCycle.label}
            </button>
            <span>Tap a category to filter</span>
          </CardDescription>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="text-left sm:text-right">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#86868B]">
              Remaining Pool
            </div>
            <div className="text-sm font-semibold text-[#1D1D1F] tabular-nums">
              {formatCurrency(totalRemaining)}{' '}
              <span className="text-xs font-normal text-[#86868B]">
                ({Math.max(0, 100 - overallPercentage)}% left)
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAddCategory}
            className="inline-flex items-center gap-1 rounded-full bg-[#0071E3]/10 px-3 py-1.5 text-xs font-medium text-[#0071E3] hover:bg-[#0071E3]/15 active:scale-[0.98] transition-all shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        <div className="space-y-3.5">
          {categories.map((category) => {
            const percentage =
              category.allocatedAmount > 0
                ? (category.spentAmount / category.allocatedAmount) * 100
                : 0;
            const remaining = category.allocatedAmount - category.spentAmount;
            const isOverBudget = remaining < 0;
            const isNearLimit = !isOverBudget && percentage >= 85;
            const isCompletedFixed =
              category.name.toLowerCase() === 'rent' && percentage === 100;

            const accentColor =
              category.color || CATEGORY_COLORS[category.name] || '#0071E3';
            let statusBadge: React.ReactNode = null;

            if (isOverBudget) {
              statusBadge = (
                <Badge variant="danger">
                  Over by {formatCurrency(Math.abs(remaining))}
                </Badge>
              );
            } else if (isCompletedFixed) {
              statusBadge = <Badge variant="success">Paid</Badge>;
            } else if (isNearLimit) {
              statusBadge = (
                <Badge variant="warning">
                  {formatCurrency(remaining)} left
                </Badge>
              );
            } else {
              statusBadge = (
                <Badge variant="secondary">
                  {formatCurrency(remaining)} left
                </Badge>
              );
            }

            const isSelected = selectedCategory === category.name;

            return (
              <div
                key={category.id}
                className={`group rounded-2xl border p-4 transition-all duration-300 ease-out ${
                  isSelected
                    ? 'border-[#0071E3]/40 bg-[#0071E3]/[0.04] shadow-2xs'
                    : 'border-black/[0.04] bg-[#F5F5F7]/50 hover:bg-[#F5F5F7] hover:border-black/[0.08]'
                }`}
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: isOverBudget ? '#E11D48' : accentColor,
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onSelectCategory(isSelected ? 'All' : category.name)
                      }
                      className="font-medium text-sm text-[#1D1D1F] hover:text-[#0071E3] transition-colors text-left"
                    >
                      {category.name}
                    </button>
                    {statusBadge}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="text-xs tabular-nums">
                      <span className="font-semibold text-[#1D1D1F]">
                        {formatCurrency(category.spentAmount)}
                      </span>
                      <span className="text-[#86868B]"> / </span>
                      <span className="text-[#86868B]">
                        {formatCurrency(category.allocatedAmount)}
                      </span>
                      <span className="ml-1.5 text-[11px] font-medium text-[#86868B]">
                        ({Math.round(percentage)}%)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenAdjustModal(category)}
                      className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.06] hover:text-[#1D1D1F] active:scale-95 transition-all"
                      title={`Edit or delete ${category.name}`}
                      aria-label={`Edit or delete ${category.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <Progress
                  value={percentage}
                  indicatorStyle={{
                    backgroundColor: isOverBudget ? '#E11D48' : accentColor,
                  }}
                />
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
