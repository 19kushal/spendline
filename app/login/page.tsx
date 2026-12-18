'use client';

import React, { Suspense, useState } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Lock,
  Mail,
  ArrowRight,
  Loader2,
  CreditCard,
  Wallet,
  CalendarDays,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { formatOrdinalDay } from '@/lib/billing-cycle';
import type { AccountType } from '@/types/budget';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const rawNext = searchParams.get('next');
  const nextPath =
    rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//')
      ? rawNext
      : '/';

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [defaultAccountType, setDefaultAccountType] =
    useState<AccountType>('credit');
  const [billingCycleStartDay, setBillingCycleStartDay] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              preferred_default_account_type: defaultAccountType,
              budget_cycle_start_day: billingCycleStartDay,
            },
          },
        });
        if (error) throw error;

        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }

        setMessage({
          type: 'success',
          text: 'Account created! Check your email to confirm, then sign in. Your default account and billing cycle preferences are saved.',
        });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        router.push(nextPath);
        router.refresh();
      }
    } catch (err: unknown) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Authentication failed.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center p-4 font-sans antialiased">
      <div className="w-full max-w-md rounded-3xl border border-black/[0.06] bg-white/90 backdrop-blur-xl p-8 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.08)]">
        <div className="flex flex-col items-center text-center mb-6">
          <Image
            src="/logo.png"
            alt="Spendline logo"
            width={52}
            height={52}
            priority
            className="h-13 w-13 rounded-2xl shadow-sm mb-3 object-cover"
          />
          <h1 className="text-xl font-semibold tracking-tight text-[#1D1D1F]">
            Smart Budget Dashboard
          </h1>
          <p className="mt-1 text-xs text-[#86868B]">
            {mode === 'signin'
              ? 'Sign in to access your synced accounts & quick-add'
              : 'Create your account and set your quick-add defaults'}
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-full bg-[#F5F5F7] p-1 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setMessage(null);
            }}
            className={`rounded-full py-1.5 text-xs font-medium transition-all ${
              mode === 'signin'
                ? 'bg-white text-[#1D1D1F] shadow-xs'
                : 'text-[#86868B] hover:text-[#1D1D1F]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setMessage(null);
            }}
            className={`rounded-full py-1.5 text-xs font-medium transition-all ${
              mode === 'signup'
                ? 'bg-white text-[#1D1D1F] shadow-xs'
                : 'text-[#86868B] hover:text-[#1D1D1F]'
            }`}
          >
            Create Account
          </button>
        </div>

        {message && (
          <div
            className={`mb-4 rounded-2xl px-4 py-3 text-xs font-medium ${
              message.type === 'error'
                ? 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                : 'bg-emerald-500/10 text-emerald-700 border border-emerald-500/20'
            }`}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-[#86868B] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Kushal"
                className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none transition-all"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#86868B] mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] py-2.5 pl-10 pr-3.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#86868B] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]" />
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] py-2.5 pl-10 pr-3.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none transition-all"
              />
            </div>
          </div>

          {mode === 'signup' && (
            <div className="space-y-3.5 rounded-2xl border border-black/[0.06] bg-[#F5F5F7]/70 p-3.5">
              <div>
                <label className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                  Default Quick-Add Account
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDefaultAccountType('credit')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium border transition-all ${
                      defaultAccountType === 'credit'
                        ? 'bg-[#1D1D1F] text-white border-[#1D1D1F] shadow-xs'
                        : 'bg-white text-[#86868B] border-black/[0.08] hover:text-[#1D1D1F]'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Credit Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultAccountType('depository')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium border transition-all ${
                      defaultAccountType === 'depository'
                        ? 'bg-[#1D1D1F] text-white border-[#1D1D1F] shadow-xs'
                        : 'bg-white text-[#86868B] border-black/[0.08] hover:text-[#1D1D1F]'
                    }`}
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    Checking
                  </button>
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#1D1D1F] mb-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-[#0071E3]" />
                  Budget Billing Cycle Start Day
                </label>
                <select
                  value={billingCycleStartDay}
                  onChange={(e) => setBillingCycleStartDay(Number(e.target.value))}
                  className="w-full rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-xs text-[#1D1D1F] focus:border-[#0071E3] focus:outline-none"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                    <option key={day} value={day}>
                      {formatOrdinalDay(day)} of each month
                      {day === 1 ? ' (Calendar Month)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0071E3] py-2.5 text-sm font-medium text-white shadow-xs hover:bg-[#0077ED] active:scale-[0.98] disabled:opacity-60 transition-all"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#86868B]" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
