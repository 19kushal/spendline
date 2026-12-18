# Smart Budget Dashboard (`quick-budget`) — Architecture & Implementation Plan

> **Target Build Folder:** `quick-budget/` (read-only reference: `money-flow/smart-budget-dashboard/money-flow/`)
> **Stack:** Next.js 16 (App Router) + TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, Supabase (Auth + PostgreSQL + RLS), Client-Side OCR (`tesseract.js`, $0 / zero API key) + Optional Gemini API fallback, Vercel Hobby Tier ($0/month)

---

## 1. Confirmed Product Decisions (User-Approved)
1. **Target Folder:** Entire application built inside `quick-budget/`.
2. **Receipt Auto-Fill Strategy ($0 / No Gemini Required in v1):**
   - Primary engine: **Client-side OCR (`tesseract.js`)** running locally in the browser with heuristic extraction for total amount, merchant name, date, and suggested category — 100% free, zero API keys, works offline.
   - Future-ready hook: Server-side `/api/parse-receipt` route supports `GEMINI_API_KEY` whenever the user chooses to enable it later, and falls back gracefully without blocking `/quick-add`.
3. **Default Account & Billing Cycle Onboarding:**
   - During **Sign Up** (and first-time setup/settings), user selects their **preferred default quick-add account** (`credit` vs. `depository`) and **budget billing cycle start day** (1–28, e.g., 1st of month or credit card statement day).
   - Both settings are saved on `public.profiles` (`default_account_id`, `budget_cycle_start_day`) and editable anytime from the dashboard.
4. **Move Transaction Between Accounts:**
   - Users can switch any logged transaction's account (e.g., Credit Card ↔ Checking) directly from Recent Transactions, automatically reversing the balance impact on the old account and applying it to the new account.

---

## 2. Audit of `money-flow/` (Read-Only Reference)

The existing Next.js project lives at `money-flow/smart-budget-dashboard/money-flow/`. Its inner `.env.local` has the valid Supabase project URL (`https://pojwvmlovojxmnkbylms.supabase.co`) and publishable key.

### Reuse / Port Directly (with Refinements)
| Source File (`money-flow/...`) | Status | Notes / Refinements |
| --- | --- | --- |
| `utils/supabase/client.ts` & `utils/supabase/server.ts` | **Port** | Clean `@supabase/ssr` setup supporting both `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. |
| `middleware.ts` | **Port + Enhance** | Refreshes auth tokens and preserves `?next=/quick-add` redirects for iPhone Back-Tap sessions. |
| `app/login/page.tsx` | **Port + Enhance** | Apple-style frosted auth card; honors `?next=` redirect; captures preferred default account type & billing cycle start day during Sign Up (stored in user metadata and applied on first login/setup). |
| `components/ui/{card,progress,badge,table}.tsx` | **Port** | Apple-inspired translucent primitives (`#F5F5F7` canvas, `rounded-3xl`, crisp borders). |
| `components/dashboard/budget-distribution.tsx` | **Port + Enhance** | Shows active billing cycle window (e.g., `Dec 1 – Dec 31` or custom cycle) + per-category progress bars and limit editor. |
| `components/dashboard/recent-transactions.tsx` | **Port + Enhance** | Supports **Expense**, **Refund** (`+$`, green), and **Transfer** (`⇄`, muted/excluded from budget), plus **Move Account** (Credit ↔ Checking) and delete actions. |
| `components/dashboard/account-balances.tsx` | **Port + Enhance** | Fix hardcoded fallbacks (`4500`/`1200`) and zero-division guard; aggregate multiple depository/credit accounts; add inline **Sync Balance** and **Set Default** toggle. |
| `components/dashboard/visual-analytics.tsx` | **Port + Fix** | Remove hardcoded Oct 12–17 mock values in `dailyPulseData` and compute purely from live Supabase transactions in the active billing cycle. |
| `components/dashboard/dashboard-client.tsx` | **Port + Enhance** | Add quick link to `/quick-add`, billing cycle picker, transaction type selector (`expense` / `refund` / `transfer`), manual balance sync, and account switcher. |
| `app/page.tsx` & `app/actions/budget.ts` | **Rebuild Cleanly** | Scope category `spentAmount` to the user's **active billing cycle**, handle `expense`/`refund`/`transfer` math cleanly, return created transaction IDs for 1-tap Undo, and add `deleteTransactionAction`, `moveTransactionAccountAction`, `setDefaultAccountAction`, `updateBudgetCycleAction`, and `updateAccountBalanceAction`. |

---

## 3. Database Schema Updates (Additive & Idempotent)

Run this script once in the **Supabase SQL Editor**:

```sql
-- 1. Create transaction_type enum idempotently
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'transaction_type') THEN
    CREATE TYPE public.transaction_type AS ENUM ('expense', 'refund', 'transfer');
  END IF;
END $$;

-- 2. Add default_account_id and budget_cycle_start_day to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS default_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS budget_cycle_start_day INTEGER NOT NULL DEFAULT 1
    CHECK (budget_cycle_start_day >= 1 AND budget_cycle_start_day <= 28);

-- 3. Add transaction_type, note, and transfer_to_account_id to transactions
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS transaction_type public.transaction_type NOT NULL DEFAULT 'expense',
  ADD COLUMN IF NOT EXISTS note TEXT,
  ADD COLUMN IF NOT EXISTS transfer_to_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;

-- 4. Performance index for billing-cycle aggregation & recent category sorting
CREATE INDEX IF NOT EXISTS idx_transactions_user_date_created
  ON public.transactions (user_id, date DESC, created_at DESC);

-- 5. Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- 6. Idempotent RLS policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can select own accounts" ON public.accounts;
CREATE POLICY "Users can select own accounts" ON public.accounts
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own accounts" ON public.accounts;
CREATE POLICY "Users can insert own accounts" ON public.accounts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own accounts" ON public.accounts;
CREATE POLICY "Users can update own accounts" ON public.accounts
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own accounts" ON public.accounts;
CREATE POLICY "Users can delete own accounts" ON public.accounts
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can select own categories" ON public.categories;
CREATE POLICY "Users can select own categories" ON public.categories
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own categories" ON public.categories;
CREATE POLICY "Users can insert own categories" ON public.categories
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own categories" ON public.categories;
CREATE POLICY "Users can update own categories" ON public.categories
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own categories" ON public.categories;
CREATE POLICY "Users can delete own categories" ON public.categories
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can select own transactions" ON public.transactions;
CREATE POLICY "Users can select own transactions" ON public.transactions
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own transactions" ON public.transactions;
CREATE POLICY "Users can insert own transactions" ON public.transactions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own transactions" ON public.transactions;
CREATE POLICY "Users can update own transactions" ON public.transactions
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own transactions" ON public.transactions;
CREATE POLICY "Users can delete own transactions" ON public.transactions
  FOR DELETE USING (auth.uid() = user_id);
```

---

## 4. Route & Component Architecture (`quick-budget/`)

```text
quick-budget/
├── .env.example
├── .env.local                      # Copied from money-flow (gitignored)
├── .gitignore
├── eslint.config.mjs
├── middleware.ts                   # Supabase session refresh + ?next= auth redirect
├── next.config.ts
├── package.json
├── tsconfig.json
├── docs/
│   └── PLAN.md
├── public/
│   └── icons/
│       ├── icon-192.png
│       └── icon-512.png
├── app/
│   ├── globals.css
│   ├── layout.tsx                  # Viewport themeColor, appleWebApp metadata
│   ├── manifest.ts                 # Built-in Next.js PWA manifest (display: standalone)
│   ├── page.tsx                    # Dashboard Server Component (billing-cycle scoped)
│   ├── login/
│   │   └── page.tsx                # Sign-in + Sign-up (default account & billing cycle)
│   ├── quick-add/
│   │   └── page.tsx                # Mobile-first quick-add Server Component
│   ├── actions/
│   │   └── budget.ts               # Server Actions (CRUD, move account, balance sync, cycle, default account)
│   └── api/
│       └── parse-receipt/
│           └── route.ts            # Optional server-side Gemini endpoint (graceful fallback if no key)
├── components/
│   ├── ui/
│   │   ├── badge.tsx
│   │   ├── card.tsx
│   │   ├── progress.tsx
│   │   └── table.tsx
│   ├── dashboard/
│   │   ├── dashboard-client.tsx
│   │   ├── account-balances.tsx
│   │   ├── budget-distribution.tsx
│   │   ├── recent-transactions.tsx
│   │   └── visual-analytics.tsx
│   └── quick-add/
│       └── quick-add-client.tsx
├── lib/
│   ├── billing-cycle.ts            # Pure billing-cycle window calculation helper
│   ├── offline-queue.ts            # localStorage queue + auto-sync on reconnect
│   └── receipt-ocr.ts              # Client-side Tesseract.js OCR + receipt parser ($0, zero key)
├── types/
│   └── budget.ts
└── utils/
    └── supabase/
        ├── client.ts
        └── server.ts
```

---

## 5. Step-by-Step Implementation Checklist

### Phase 1: Discovery & Architecture
- [x] Audit `money-flow/` config, schema, auth, and UI components
- [x] Write `quick-budget/docs/PLAN.md` and incorporate user clarifications

### Phase 2: Foundation & Environment Setup
- [x] Scaffold `quick-budget/` Next.js App Router project (`package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.gitignore`)
- [x] Configure `.env.local` (copied from `money-flow/`) and `.env.example`
- [x] Output Supabase SQL migration script cleanly for user to run in Supabase SQL Editor
- [x] Port Supabase helpers (`utils/supabase/*`), `proxy.ts` (Next.js 16 convention), `app/login/page.tsx` (with sign-up default account & billing cycle), `types/budget.ts`, and `lib/billing-cycle.ts`
- [x] Install dependencies and verify clean baseline build

### Phase 3: Vertical Slice Implementation
- [x] **Slice 1 — Ported Smart Budget Dashboard:** Port UI primitives and dashboard sections (`app/page.tsx`, `app/actions/budget.ts`, `components/dashboard/*`) with live billing-cycle-scoped Supabase data and zero mock chart data.
- [x] **Slice 2 — Ultra-Fast `/quick-add` + Offline Resilience:** Build `app/quick-add/page.tsx`, `components/quick-add/quick-add-client.tsx`, and `lib/offline-queue.ts` (auto-focused decimal input, frequency/recency-sorted 1-tap category pills, collapsible merchant/account/type drawer, instant Save + 1-tap Undo toast + `+ Log Another`, `localStorage` offline queue with auto-sync).
- [x] **Slice 3 — Native-Feeling iOS PWA Support:** Add `app/manifest.ts`, `viewport.themeColor` & `appleWebApp` metadata in `app/layout.tsx`, generate crisp PNG icons (`public/icons/icon-192.png`, `public/icons/icon-512.png`, `app/apple-icon.png`), and preserve `?next=/quick-add` auth redirect in `proxy.ts` + `/login`.
- [x] **Slice 4 — Receipt Photo Auto-Fill (Zero-Key Local OCR + Optional Gemini Hook):** Implement `lib/receipt-ocr.ts` (client-side `tesseract.js` OCR, $0 / zero API key) + `app/api/parse-receipt/route.ts` (optional server-side Gemini API when `GEMINI_API_KEY` is configured), wired into `/quick-add` for 1-tap confirmation.
- [x] **Slice 5 — Refunds, Transfers, Move Account & Manual Balance Sync:** Complete dashboard UI & server actions for `refund` and `transfer` transactions, switching any transaction's account (Credit ↔ Checking) with dual-account reconciliation, manual account balance sync, default account toggle, and billing cycle selector.

### Phase 4: Pre-Deployment Hardening & QA
- [x] Security audit: auth guards on all routes/actions/API endpoints, RLS `auth.uid() = user_id` check, image upload validation, zero client-side key leakage
- [x] Final TypeScript (`tsc --noEmit`), ESLint (`npm run lint`), and production build (`next build --webpack`) verification with zero errors/warnings
- [x] Deliver deployment handoff: Supabase SQL migration, Vercel env vars, local run commands, optional Gemini setup + alternatives, and iPhone Back-Tap Shortcut setup guide
