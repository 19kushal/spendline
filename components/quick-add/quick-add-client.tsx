'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { NavLink } from '@/components/ui/nav-link';
import {
  LayoutDashboard,
  ChevronDown,
  ChevronUp,
  Camera,
  CheckCircle2,
  RotateCcw,
  Plus,
  WifiOff,
  RefreshCw,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  Account,
  BudgetCategory,
  TransactionType,
  CATEGORY_COLORS,
  formatCurrency,
  formatDate,
  getTodayISO,
} from '@/types/budget';
import {
  addTransactionAction,
  deleteTransactionAction,
} from '@/app/actions/budget';
import {
  enqueueOfflineTransaction,
  getOfflineQueue,
  removeOfflineTransaction,
  type OfflineQueuedTransaction,
} from '@/lib/offline-queue';
import { parseReceiptLocally } from '@/lib/receipt-ocr';

interface SavedToastState {
  transactionId: string | null;
  offlineClientId: string | null;
  amount: number;
  label: string;
  isOffline: boolean;
}

export function QuickAddClient({
  accounts,
  categories,
  defaultAccountId,
}: {
  accounts: Account[];
  categories: BudgetCategory[];
  defaultAccountId: string;
}) {
  const amountInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);

  const [amountRaw, setAmountRaw] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    categories[0]?.id ?? ''
  );
  const [accountId, setAccountId] = useState<string>(
    defaultAccountId || accounts[0]?.id || ''
  );
  const [transactionType, setTransactionType] =
    useState<TransactionType>('expense');
  const [transferToAccountId, setTransferToAccountId] = useState<string>(
    accounts.find((a) => a.id !== (defaultAccountId || accounts[0]?.id))?.id ??
      ''
  );
  const [merchantName, setMerchantName] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [showDetails, setShowDetails] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<SavedToastState | null>(null);

  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedTransaction[]>(
    []
  );
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);

  const syncOfflineQueue = useCallback(async () => {
    const pending = getOfflineQueue();
    setOfflineQueue(pending);
    if (
      pending.length === 0 ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      return;
    }

    setIsSyncingQueue(true);
    try {
      for (const item of pending) {
        try {
          await addTransactionAction({
            amount: item.amount,
            categoryId: item.categoryId,
            accountId: item.accountId,
            transferToAccountId: item.transferToAccountId,
            transactionType: item.transactionType,
            merchantName: item.merchantName,
            date: item.date,
            note: item.note,
          });
          removeOfflineTransaction(item.clientId);
        } catch {
          // Stop flushing on first network/server error; retry on next online event
          break;
        }
      }
    } finally {
      setOfflineQueue(getOfflineQueue());
      setIsSyncingQueue(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Defer initial hydration-safe sync to next microtask
    const initTimer = window.setTimeout(() => {
      const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
      setIsOnline(onlineNow);
      if (onlineNow) {
        void syncOfflineQueue();
      } else {
        setOfflineQueue(getOfflineQueue());
      }
    }, 0);

    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncOfflineQueue]);

  useEffect(() => {
    // Auto-focus numeric keypad immediately on mount
    const timer = window.setTimeout(() => {
      amountInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);

  const parsedAmount = parseFloat(amountRaw);
  const isAmountValid = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const selectedCategory = categories.find((c) => c.id === selectedCategoryId);
  const selectedAccount = accounts.find((a) => a.id === accountId);

  const resetForNextEntry = () => {
    setAmountRaw('');
    setMerchantName('');
    setNote('');
    setDate(getTodayISO());
    setTransactionType('expense');
    setScanNotice(null);
    setErrorMsg(null);
    setSavedToast(null);
    window.setTimeout(() => amountInputRef.current?.focus(), 40);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAmountValid || !accountId) return;

    setErrorMsg(null);
    setIsSaving(true);

    const effectiveDestId =
      transactionType === 'transfer'
        ? transferToAccountId && transferToAccountId !== accountId
          ? transferToAccountId
          : accounts.find((a) => a.id !== accountId)?.id ?? null
        : null;

    const categoryLabel =
      transactionType === 'transfer'
        ? 'Transfer'
        : selectedCategory?.name ?? 'Uncategorized';

    const resolvedMerchant =
      merchantName.trim() ||
      (transactionType === 'transfer'
        ? 'Account Transfer'
        : transactionType === 'refund'
          ? `${categoryLabel} Refund`
          : categoryLabel);

    const payload = {
      amount: Number(parsedAmount.toFixed(2)),
      categoryId:
        transactionType === 'transfer' ? null : selectedCategoryId || null,
      accountId,
      transferToAccountId: effectiveDestId,
      transactionType,
      merchantName: resolvedMerchant,
      date,
      note: note.trim() || null,
    };

    // Offline path: queue immediately in localStorage
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const queued = enqueueOfflineTransaction({
        ...payload,
        categoryName: categoryLabel,
      });
      setOfflineQueue(getOfflineQueue());
      setSavedToast({
        transactionId: null,
        offlineClientId: queued.clientId,
        amount: payload.amount,
        label: categoryLabel,
        isOffline: true,
      });
      setAmountRaw('');
      setMerchantName('');
      setNote('');
      setIsSaving(false);
      return;
    }

    try {
      const result = await addTransactionAction(payload);
      setSavedToast({
        transactionId: result.id,
        offlineClientId: null,
        amount: payload.amount,
        label: categoryLabel,
        isOffline: false,
      });
      setAmountRaw('');
      setMerchantName('');
      setNote('');
      setScanNotice(null);
    } catch (err: unknown) {
      // Network drop or transient fetch error -> fallback to offline queue
      const msg = err instanceof Error ? err.message : '';
      const looksOffline =
        !navigator.onLine ||
        /fetch|network|offline|timeout|failed to fetch/i.test(msg);

      if (looksOffline) {
        const queued = enqueueOfflineTransaction({
          ...payload,
          categoryName: categoryLabel,
        });
        setOfflineQueue(getOfflineQueue());
        setSavedToast({
          transactionId: null,
          offlineClientId: queued.clientId,
          amount: payload.amount,
          label: categoryLabel,
          isOffline: true,
        });
        setAmountRaw('');
        setMerchantName('');
        setNote('');
      } else {
        setErrorMsg(msg || 'Could not save expense. Please try again.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleUndo = async () => {
    if (!savedToast) return;
    setErrorMsg(null);
    try {
      if (savedToast.isOffline && savedToast.offlineClientId) {
        removeOfflineTransaction(savedToast.offlineClientId);
        setOfflineQueue(getOfflineQueue());
      } else if (savedToast.transactionId) {
        await deleteTransactionAction(savedToast.transactionId);
      }
      setAmountRaw(String(savedToast.amount));
      setSavedToast(null);
      window.setTimeout(() => amountInputRef.current?.focus(), 40);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to undo transaction.'
      );
    }
  };

  const handleReceiptSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    setScanNotice('Scanning receipt...');
    setErrorMsg(null);

    try {
      // 1. Check optional server-side Gemini endpoint first (auto-falls back if key is unset)
      let filled = false;
      if (navigator.onLine) {
        try {
          const fd = new FormData();
          fd.append('receipt', file);
          fd.append('categories', categories.map((c) => c.name).join(', '));
          const res = await fetch('/api/parse-receipt', {
            method: 'POST',
            body: fd,
          });
          if (res.ok) {
            const data = await res.json();
            if (data.mode === 'gemini') {
              if (data.amount) setAmountRaw(String(data.amount));
              if (data.merchantName) {
                setMerchantName(data.merchantName);
                setShowDetails(true);
              }
              if (data.date) setDate(data.date);
              if (data.suggestedCategoryName) {
                const match = categories.find(
                  (c) =>
                    c.name.toLowerCase() ===
                    String(data.suggestedCategoryName).toLowerCase()
                );
                if (match) setSelectedCategoryId(match.id);
              }
              setScanNotice('Receipt auto-filled — review & tap Save.');
              filled = true;
            }
          }
        } catch {
          // Fall through cleanly to local OCR
        }
      }

      // 2. Default $0 / zero-key client-side OCR (tesseract.js)
      if (!filled) {
        const localResult = await parseReceiptLocally(file, categories);
        if (localResult.amount) setAmountRaw(String(localResult.amount));
        if (localResult.merchantName) {
          setMerchantName(localResult.merchantName);
          setShowDetails(true);
        }
        if (localResult.date) setDate(localResult.date);
        if (localResult.suggestedCategoryId) {
          setSelectedCategoryId(localResult.suggestedCategoryId);
        }
        setScanNotice(
          localResult.amount || localResult.merchantName
            ? 'Receipt scanned locally (on-device OCR) — verify & tap Save.'
            : 'Scan finished, but total was unclear — type amount to save.'
        );
      }
    } catch {
      setErrorMsg('Could not read receipt photo. Enter the amount manually.');
      setScanNotice(null);
    } finally {
      setIsScanning(false);
      if (receiptInputRef.current) {
        receiptInputRef.current.value = '';
      }
    }
  };

  if (accounts.length === 0) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-full max-w-sm rounded-3xl border border-black/[0.06] bg-white/95 p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-[#1D1D1F]">
            Finish quick setup first
          </h1>
          <p className="mt-2 text-xs text-[#86868B]">
            Complete the 3-step setup tour on your dashboard to add your real
            accounts and budget categories.
          </p>
          <NavLink
            href="/"
            icon={<LayoutDashboard className="h-4 w-4" />}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#0071E3] px-5 py-2.5 text-xs font-medium text-white"
          >
            Start Setup Tour
          </NavLink>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col font-sans antialiased pb-safe">
      {/* Compact Top Bar */}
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
          {!isOnline && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
          {offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={() => void syncOfflineQueue()}
              disabled={isSyncingQueue || !isOnline}
              className="inline-flex items-center gap-1 rounded-full bg-[#0071E3]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#0071E3]"
            >
              <RefreshCw
                className={`h-3 w-3 ${isSyncingQueue ? 'animate-spin' : ''}`}
              />
              {offlineQueue.length} queued
            </button>
          )}
        </div>

        <NavLink
          href="/"
          icon={<LayoutDashboard className="h-3.5 w-3.5 text-[#0071E3]" />}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/90 px-3 py-1.5 text-xs font-medium text-[#1D1D1F] shadow-2xs active:scale-95 transition-all"
        >
          Dashboard
        </NavLink>
      </header>

      <main className="flex-1 flex flex-col justify-between px-4 pb-6 pt-2 max-w-md w-full mx-auto">
        {/* Instant Confirmation + 1-Tap Undo Toast */}
        {savedToast && (
          <div className="mb-4 rounded-3xl border border-emerald-500/20 bg-white/95 p-4 shadow-md animate-slide-down">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#1D1D1F]">
                    {savedToast.isOffline ? 'Queued offline: ' : 'Saved '}
                    {formatCurrency(savedToast.amount)} → {savedToast.label}
                  </div>
                  <div className="text-[11px] text-[#86868B]">
                    {savedToast.isOffline
                      ? 'Will sync automatically when signal returns'
                      : `${selectedAccount?.name ?? 'Account'} updated`}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] py-2 text-xs font-medium text-[#1D1D1F] active:scale-95 transition-all"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={resetForNextEntry}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] py-2 text-xs font-medium text-white active:scale-95 transition-all"
              >
                <Plus className="h-3.5 w-3.5" />
                Log Another
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mb-3 flex items-center gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {scanNotice && (
          <div className="mb-3 flex items-center gap-2 rounded-2xl border border-[#0071E3]/20 bg-white/90 px-4 py-2.5 text-xs font-medium text-[#1D1D1F]">
            {isScanning ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#0071E3] shrink-0" />
            ) : (
              <Camera className="h-4 w-4 text-[#0071E3] shrink-0" />
            )}
            <span>{scanNotice}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="flex-1 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Giant Auto-Focused Amount Input */}
            <div className="rounded-3xl border border-black/[0.06] bg-white/95 p-6 shadow-xs text-center">
              <label
                htmlFor="quick-add-amount"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#86868B]"
              >
                {transactionType === 'refund'
                  ? 'Refund Amount'
                  : transactionType === 'transfer'
                    ? 'Transfer Amount'
                    : 'Amount'}
              </label>
              <div className="mt-2 flex items-center justify-center">
                <span className="text-4xl font-semibold text-[#86868B] mr-1">
                  $
                </span>
                <input
                  ref={amountInputRef}
                  id="quick-add-amount"
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  autoFocus
                  autoComplete="off"
                  placeholder="0.00"
                  value={amountRaw}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9.]/g, '');
                    // Allow at most one decimal point and 2 decimal places
                    const parts = v.split('.');
                    if (parts.length > 2) return;
                    if (parts[1] && parts[1].length > 2) return;
                    setAmountRaw(v);
                  }}
                  className="w-48 bg-transparent text-center text-5xl font-semibold tracking-tight text-[#1D1D1F] placeholder:text-[#86868B]/35 focus:outline-none tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                className="mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs text-[#86868B] hover:bg-black/[0.04] hover:text-[#1D1D1F] transition-colors"
              >
                <span>
                  {selectedAccount?.name ?? 'Default Account'} ·{' '}
                  {date === getTodayISO() ? 'Today' : formatDate(date)}
                </span>
              </button>
            </div>

            {/* 1-Tap Category Pills (hidden only for Transfer) */}
            {transactionType !== 'transfer' && (
              <div>
                <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                  Category
                </div>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const isActive = selectedCategoryId === cat.id;
                    const dotColor =
                      cat.color || CATEGORY_COLORS[cat.name] || '#0071E3';
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium transition-all active:scale-95 ${
                          isActive
                            ? 'bg-[#1D1D1F] text-white shadow-sm'
                            : 'bg-white text-[#1D1D1F] border border-black/[0.06] hover:bg-white/80'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: dotColor }}
                        />
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Subtle Row: Receipt Snap + Optional Details Toggle */}
            <div className="flex items-center justify-between gap-2">
              <input
                ref={receiptInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleReceiptSelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={isScanning}
                onClick={() => receiptInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 py-2 text-xs font-medium text-[#1D1D1F] shadow-2xs active:scale-95 disabled:opacity-60 transition-all"
              >
                {isScanning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0071E3]" />
                ) : (
                  <Camera className="h-3.5 w-3.5 text-[#0071E3]" />
                )}
                {isScanning ? 'Scanning...' : 'Snap Receipt'}
              </button>

              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-medium text-[#86868B] hover:text-[#1D1D1F] transition-colors"
              >
                <span>Merchant, Account & Type</span>
                {showDetails ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {/* Collapsible Optional Details Drawer */}
            {showDetails && (
              <div className="rounded-3xl border border-black/[0.06] bg-white/90 p-4 space-y-3.5 shadow-2xs animate-slide-up">
                {/* Subtle Transaction Type Selector */}
                <div className="grid grid-cols-3 rounded-full bg-[#F5F5F7] p-1">
                  {(['expense', 'refund', 'transfer'] as TransactionType[]).map(
                    (t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTransactionType(t)}
                        className={`rounded-full py-1.5 text-xs font-medium capitalize transition-all ${
                          transactionType === t
                            ? 'bg-white text-[#1D1D1F] shadow-xs'
                            : 'text-[#86868B]'
                        }`}
                      >
                        {t}
                      </button>
                    )
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#86868B] mb-1">
                    Merchant / Label (Optional)
                  </label>
                  <input
                    type="text"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    placeholder="e.g., Sweetgreen, Trader Joe's"
                    className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-sm text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#86868B] mb-1">
                      {transactionType === 'transfer' ? 'From' : 'Account'}
                    </label>
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {transactionType === 'transfer' ? (
                    <div>
                      <label className="block text-[11px] font-medium text-[#86868B] mb-1">
                        To Account
                      </label>
                      <select
                        value={transferToAccountId}
                        onChange={(e) => setTransferToAccountId(e.target.value)}
                        className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                      >
                        {accounts
                          .filter((a) => a.id !== accountId)
                          .map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-medium text-[#86868B] mb-1">
                        Date
                      </label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#86868B] mb-1">
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional note..."
                    className="w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2 text-xs text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Prominent Thumb-Friendly Save CTA */}
          <div className="pt-3">
            <button
              type="submit"
              disabled={!isAmountValid || isSaving}
              className="w-full rounded-full bg-[#0071E3] py-4 text-base font-semibold text-white shadow-md hover:bg-[#0077ED] active:scale-[0.98] disabled:opacity-45 transition-all flex items-center justify-center gap-2"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Saving...
                </>
              ) : isAmountValid ? (
                <>
                  Save {formatCurrency(parsedAmount)}
                  {transactionType === 'transfer'
                    ? ' Transfer'
                    : selectedCategory
                      ? ` → ${selectedCategory.name}`
                      : ''}
                </>
              ) : (
                'Enter Amount to Save'
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
