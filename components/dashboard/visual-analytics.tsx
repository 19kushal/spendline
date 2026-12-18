'use client';

import React, { useState, useMemo } from 'react';
import { BarChart3, Activity } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';
import {
  BudgetCategory,
  Transaction,
  CATEGORY_COLORS,
  formatCurrency,
} from '@/types/budget';
import { BillingCycleWindow, isDateInCycle } from '@/lib/billing-cycle';
import { Card } from '@/components/ui/card';

export function VisualAnalyticsSection({
  categories,
  transactions,
  activeCycle,
  selectedCategory,
  onSelectCategory,
}: {
  categories: BudgetCategory[];
  transactions: Transaction[];
  activeCycle: BillingCycleWindow;
  selectedCategory: string;
  onSelectCategory: (catName: string) => void;
}) {
  const [chartMode, setChartMode] = useState<'comparison' | 'pulse'>(
    'comparison'
  );

  const totalSpent = useMemo(
    () => categories.reduce((sum, c) => sum + c.spentAmount, 0),
    [categories]
  );
  const totalAllocated = useMemo(
    () => categories.reduce((sum, c) => sum + c.allocatedAmount, 0),
    [categories]
  );

  const pieData = useMemo(
    () =>
      categories.map((cat) => ({
        name: cat.name,
        value: cat.spentAmount,
        allocated: cat.allocatedAmount,
        remaining: Math.max(0, cat.allocatedAmount - cat.spentAmount),
        color: cat.color || CATEGORY_COLORS[cat.name] || '#0071E3',
      })),
    [categories]
  );

  // Pure live Supabase daily net spend across the active billing cycle (no mock data)
  const dailyPulseData = useMemo(() => {
    const grouped = new Map<string, number>();

    const cycleTxns = transactions.filter(
      (t) =>
        t.transactionType !== 'transfer' && isDateInCycle(t.date, activeCycle)
    );

    for (const t of cycleTxns) {
      const delta = t.transactionType === 'refund' ? -t.amount : t.amount;
      grouped.set(t.date, Number(((grouped.get(t.date) ?? 0) + delta).toFixed(2)));
    }

    const sortedDates = Array.from(grouped.keys()).sort();
    return sortedDates.map((isoDate) => {
      const [y, m, d] = isoDate.split('-').map(Number);
      const label =
        y && m && d
          ? new Date(y, m - 1, d).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            })
          : isoDate;
      return {
        day: label,
        spend: Math.max(0, grouped.get(isoDate) ?? 0),
      };
    });
  }, [transactions, activeCycle]);

  return (
    <section
      aria-labelledby="visual-analytics-heading"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      <Card className="lg:col-span-5 p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <div>
            <h3
              id="visual-analytics-heading"
              className="text-base font-semibold tracking-tight text-[#1D1D1F]"
            >
              Spending Ring
            </h3>
            <p className="text-xs text-[#86868B]">
              {activeCycle.label} · Click a segment to filter
            </p>
          </div>
          {selectedCategory !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectCategory('All')}
              className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-xs font-medium text-[#0071E3] hover:bg-black/[0.06] transition-colors"
            >
              Reset ({selectedCategory})
            </button>
          )}
        </div>

        <div className="relative h-60 w-full my-2">
          <ResponsiveContainer width="100%" height="100%">
            <RechartsPieChart>
              <Pie
                data={
                  totalSpent > 0
                    ? pieData
                    : [{ name: 'No spend yet', value: 1, color: '#E5E5EA' }]
                }
                cx="50%"
                cy="50%"
                innerRadius={68}
                outerRadius={92}
                paddingAngle={totalSpent > 0 ? 4 : 0}
                dataKey="value"
                stroke="none"
                onClick={(entry) => {
                  if (totalSpent > 0 && entry?.name) {
                    onSelectCategory(
                      selectedCategory === entry.name ? 'All' : entry.name
                    );
                  }
                }}
                className={
                  totalSpent > 0
                    ? 'cursor-pointer focus:outline-none'
                    : 'focus:outline-none'
                }
              >
                {totalSpent > 0 ? (
                  pieData.map((entry) => {
                    const isDimmed =
                      selectedCategory !== 'All' &&
                      selectedCategory !== entry.name;
                    return (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        opacity={isDimmed ? 0.25 : 1}
                      />
                    );
                  })
                ) : (
                  <Cell fill="#E5E5EA" />
                )}
              </Pie>
              {totalSpent > 0 && (
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '16px',
                    border: '1px solid rgba(0,0,0,0.06)',
                    boxShadow: '0 8px 24px -4px rgba(0,0,0,0.1)',
                    fontSize: '12px',
                  }}
                />
              )}
            </RechartsPieChart>
          </ResponsiveContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#86868B]">
              {selectedCategory === 'All' ? 'Cycle Spent' : selectedCategory}
            </span>
            <span className="mt-0.5 text-xl font-bold tracking-tight text-[#1D1D1F] tabular-nums">
              {selectedCategory === 'All'
                ? formatCurrency(totalSpent)
                : formatCurrency(
                    pieData.find((d) => d.name === selectedCategory)?.value ?? 0
                  )}
            </span>
            <span className="text-[11px] text-[#86868B]">
              of {formatCurrency(totalAllocated)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-black/[0.05]">
          {pieData.map((item) => {
            const share =
              totalSpent > 0 ? Math.round((item.value / totalSpent) * 100) : 0;
            const active = selectedCategory === item.name;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => onSelectCategory(active ? 'All' : item.name)}
                className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition-all duration-200 ${
                  active
                    ? 'bg-[#1D1D1F] text-white shadow-xs'
                    : 'hover:bg-[#F5F5F7] text-[#1D1D1F]'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate font-medium">{item.name}</span>
                </span>
                <span
                  className={`ml-1 text-[11px] tabular-nums ${
                    active ? 'text-white/80' : 'text-[#86868B]'
                  }`}
                >
                  {share}%
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="lg:col-span-7 p-6 flex flex-col justify-between">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold tracking-tight text-[#1D1D1F]">
              {chartMode === 'comparison'
                ? 'Allocated vs. Remaining by Bucket'
                : 'Daily Net Spending'}
            </h3>
            <p className="text-xs text-[#86868B]">
              {chartMode === 'comparison'
                ? 'Spent vs. remaining allowance per category this cycle'
                : 'Live daily spend velocity (refunds netted, transfers excluded)'}
            </p>
          </div>

          <div className="inline-flex rounded-full bg-[#F5F5F7] p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartMode('comparison')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all duration-200 ${
                chartMode === 'comparison'
                  ? 'bg-white text-[#1D1D1F] shadow-xs'
                  : 'text-[#86868B] hover:text-[#1D1D1F]'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Buckets
            </button>
            <button
              type="button"
              onClick={() => setChartMode('pulse')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all duration-200 ${
                chartMode === 'pulse'
                  ? 'bg-white text-[#1D1D1F] shadow-xs'
                  : 'text-[#86868B] hover:text-[#1D1D1F]'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Daily Trend
            </button>
          </div>
        </div>

        <div className="relative h-64 w-full mt-4">
          {chartMode === 'comparison' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={pieData}
                margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(0,0,0,0.05)"
                />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#86868B', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#86868B', fontSize: 11 }}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  cursor={{ fill: 'rgba(0,0,0,0.03)', radius: 8 }}
                  contentStyle={{
                    borderRadius: '16px',
                    border: '1px solid rgba(0,0,0,0.06)',
                    boxShadow: '0 8px 24px -4px rgba(0,0,0,0.1)',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="value"
                  name="Spent"
                  fill="#1D1D1F"
                  radius={[6, 6, 6, 6]}
                  barSize={18}
                />
                <Bar
                  dataKey="remaining"
                  name="Remaining"
                  fill="#34C759"
                  radius={[6, 6, 6, 6]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : dailyPulseData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[#86868B]">
              No expenses logged in this billing cycle yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={dailyPulseData}
                margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="appleBlueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0071E3" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0071E3" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(0,0,0,0.05)"
                />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#86868B', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#86868B', fontSize: 11 }}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '16px',
                    border: '1px solid rgba(0,0,0,0.06)',
                    boxShadow: '0 8px 24px -4px rgba(0,0,0,0.1)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="spend"
                  name="Daily Net Spend"
                  stroke="#0071E3"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#appleBlueFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-black/[0.05] pt-3 text-xs text-[#86868B]">
          <div className="flex items-center gap-4">
            {chartMode === 'comparison' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1D1D1F]" />
                  Spent in Cycle
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#34C759]" />
                  Remaining Allowance
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0071E3]" />
                Live Cycle Transactions
              </span>
            )}
          </div>
          <span className="font-medium text-[#1D1D1F]">{activeCycle.label}</span>
        </div>
      </Card>
    </section>
  );
}
