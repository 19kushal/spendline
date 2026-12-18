import React from 'react';
import Image from 'next/image';
import { Loader2 } from 'lucide-react';

export default function QuickAddLoading() {
  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col font-sans antialiased">
      <div className="fixed top-0 inset-x-0 z-50 h-0.5 bg-[#0071E3]/15 overflow-hidden">
        <div className="h-full w-1/3 bg-[#0071E3] animate-progress-slide rounded-full" />
      </div>

      <header className="flex items-center justify-between px-4 pt-4 pb-2 max-w-md w-full mx-auto">
        <div className="flex items-center gap-2">
          <Image
            src="/logo.png"
            alt="Spendline logo"
            width={28}
            height={28}
            priority
            className="h-7 w-7 rounded-lg shadow-2xs object-cover"
          />
          <span className="text-base font-semibold tracking-tight text-[#1D1D1F]">
            Quick Add
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#86868B]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0071E3]" />
          Loading...
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-between px-4 pb-6 pt-2 max-w-md w-full mx-auto space-y-5">
        <div className="space-y-5">
          <div className="h-36 rounded-3xl border border-black/[0.06] bg-white/85 p-6 animate-pulse flex flex-col items-center justify-center gap-3">
            <div className="h-3 w-16 rounded-full bg-black/[0.06]" />
            <div className="h-12 w-40 rounded-2xl bg-black/[0.08]" />
            <div className="h-3 w-28 rounded-full bg-black/[0.05]" />
          </div>

          <div className="flex flex-wrap gap-2">
            {[84, 72, 92, 96, 112].map((w, idx) => (
              <div
                key={idx}
                style={{ width: w }}
                className="h-10 rounded-full bg-white/85 border border-black/[0.06] animate-pulse"
              />
            ))}
          </div>
        </div>

        <div className="h-14 w-full rounded-full bg-[#0071E3]/30 animate-pulse" />
      </main>
    </div>
  );
}
