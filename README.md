# Nazwa Farm — Business Accounting & Management System

A production-ready accounting web app for **Nazwa Farm** (UAE vegetable farming & fresh vegetable supply): customers, sales invoices, payments, dues, expenses, employees, payroll, cash & bank, reports — with English/বাংলা UI, AED accounting, and a PWA interface.

Website: https://nazwafarm.com · Currency: AED (integer fils) · Timezone: Asia/Dubai

## Tech stack

- **Frontend:** HTML5, CSS3, Vanilla JS (ES modules), Tailwind CSS (CDN), Chart.js, jsPDF
- **Backend:** Supabase (PostgreSQL + Auth + RLS + transactional RPC functions)
- **PWA:** manifest + service worker (shell cached; financial data always live)

## Quick start

1. **Supabase project** → Project Settings → API → copy the Project URL and `anon` key.
2. `copy js/config.example.js js/config.js` and paste your URL + anon key into it.
3. Run these in the Supabase SQL Editor, **in order**:
   `supabase/001_schema.sql` → `002_functions_triggers.sql` → `003_rls_policies.sql` → `004_views.sql` → `seed.sql`
4. Start the app:
   - Windows: double-click **`start-app.bat`**, or
   - Any OS: `python -m http.server 5173` (or any static server) in the project root
5. Open `http://localhost:5173` → **register the first account — it automatically becomes the admin.**

## Accounting model (short version)

- All money stored as integer **fils** (1 AED = 100 fils); totals recalculated **server-side** in database transactions — the browser never posts trusted totals.
- **Customer due** = opening balance + posted sales + debit adjustments − posted payments − credit adjustments.
- **P&L (accrual):** sales by invoice date; expenses by expense date; payroll cost = approved payroll net for its payroll month.
- **Cash flow:** only real `cash_transactions` rows; internal transfers never count as revenue/expense.
- Salary advances are recorded once, deducted from exactly one payroll (`deducted_payroll_id`), never double-counted.
- Every posted change lands in an **immutable audit log**; reversals create reversed rows — posted data is never silently mutated.

## Project structure

```
index.html          App shell (sidebar, header, router mount)
css/app.css         Base styles (Tailwind component classes inline in index.html)
js/config.js        Supabase URL + anon key (gitignored — from config.example.js)
js/core/            Router, UI toolkit, i18n, auth, API layer, formatters, dates
js/i18n/            English + Bangla dictionaries
js/modules/         One file per module (dashboard, customers, invoices, …)
supabase/           SQL migrations 001–004 + seed
assets/             Logo, PWA icons, fonts
sw.js / manifest.json
```

## Modules

Dashboard · Customers · Sales & Invoices · Customer Payments · Customer Due · Expenses · Employees · Payroll & Salary (incl. advances + Monthly Salary PDF) · Cash & Bank · Reports · Settings · Backup & Restore

## Roles

- **ADMIN** — full access: users, master data, voids/reversals, approvals, settings.
- **STAFF** — adds customers, creates invoices/payments/expenses via RPCs; cannot delete posted records, edit approved payroll, or touch settings. Enforced by Row Level Security in the database, not just the UI.

## Current status

Cycle 1 delivered (architecture, database + security, dashboard, bilingual shell, PWA). See `docs/` for setup and testing guides as they are added in later cycles.
