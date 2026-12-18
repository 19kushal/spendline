import React from 'react';
import Image from 'next/image';
import { Loader2 } from 'lucide-react';

export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] font-sans antialiased">
      {/* Top animated progress bar */}
      <div className="fixed top-0 inset-x-0 z-50 h-0.5 bg-[#0071E3]/15 overflow-hidden">
        <div className="h-full w-1/3 bg-[#0071E3] animate-progress-slide rounded-full" />
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {/* Header status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt="Spendline logo"
              width={36}
              height={36}
              priority
              className="h-9 w-9 rounded-xl shadow-xs object-cover"
            />
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1D1D1F]">
                <Loader2 className="h-4 w-4 animate-spin text-[#0071E3]" />
                Loading your dashboard...
              </div>
              <div className="text-xs text-[#86868B]">
                Syncing live balances &amp; budget buckets
              </div>
            </div>
          </div>
        </div>

        {/* Account Balance Skeletons */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-44 rounded-3xl border border-black/[0.06] bg-white/80 p-6 animate-pulse"
            >
              <div className="h-3.5 w-32 rounded-full bg-black/[0.06]" />
              <div className="mt-6 h-8 w-40 rounded-2xl bg-black/[0.08]" />
              <div className="mt-8 h-3 w-full rounded-full bg-black/[0.05]" />
            </div>
          ))}
        </div>

        {/* Charts & Buckets Skeletons */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 h-72 rounded-3xl border border-black/[0.06] bg-white/80 p-6 animate-pulse">
            <div className="h-4 w-32 rounded-full bg-black/[0.06]" />
            <div className="mt-8 mx-auto h-40 w-40 rounded-full border-[14px] border-black/[0.06]" />
          </div>
          <div className="lg:col-span-7 h-72 rounded-3xl border border-black/[0.06] bg-white/80 p-6 animate-pulse space-y-4">
            <div className="h-4 w-44 rounded-full bg-black/[0.06]" />
            <div className="h-12 w-full rounded-2xl bg-black/[0.05]" />
            <div className="h-12 w-full rounded-2xl bg-black/[0.05]" />
            <div className="h-12 w-full rounded-2xl bg-black/[0.05]" />
          </div>
        </div>
      </div>
    </div>
  );
}
