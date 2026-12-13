-- ============================================================
-- NAZWA FARM — 001_schema.sql
-- Tables, enums, constraints, indexes.
-- Run in Supabase SQL Editor (as postgres), in order 001→002→003→004.
-- Money is stored as BIGINT fils (1 AED = 100 fils). Timezone: Asia/Dubai.
-- ============================================================

begin;

create extension if not exists pgcrypto;

-- ============================================================
-- ENUMS
-- ============================================================
create type user_role as enum ('admin', 'staff');
create type customer_category as enum ('grocery', 'restaurant', 'supermarket', 'wholesale', 'individual', 'other');
create type invoice_status as enum ('draft', 'posted', 'void');
create type payment_status as enum ('unpaid', 'partial', 'paid');
create type pay_method as enum ('cash', 'bank', 'card', 'other');
create type adj_type as enum ('debit', 'credit');
create type post_status as enum ('posted', 'reversed');
create type sale_unit as enum ('kg', 'gram', 'bundle', 'piece', 'box', 'crate', 'bag', 'other');
create type expense_category as enum (
  'seeds', 'fertilizers', 'pesticides', 'water_irrigation', 'electricity', 'farm_labour',
  'staff_salary', 'vehicle_fuel', 'vehicle_maintenance', 'transportation', 'packaging',
  'equipment', 'land_rent', 'warehouse', 'marketing', 'other'
);
create type expense_source as enum ('manual', 'payroll');
create type employee_position as enum ('farm_worker', 'driver', 'supervisor', 'accountant', 'packing_worker', 'sales_staff', 'other');
create type salary_type as enum ('monthly', 'daily');
create type employee_status as enum ('active', 'archived');
create type payroll_status as enum ('draft', 'approved', 'partial', 'paid');
create type account_type as enum ('cash', 'bank');
create type txn_direction as enum ('in', 'out');
create type txn_source as enum (
  'opening_balance', 'customer_payment', 'expense', 'salary_payment', 'advance',
  'deposit', 'withdrawal', 'transfer_in', 'transfer_out', 'adjustment'
);
create type doc_type as enum ('invoice', 'payment', 'expense');
create type advance_status as enum ('open', 'deducted', 'reversed');

-- ============================================================
-- BUSINESS (single business — one row)
-- ============================================================
create table business_settings (
  id                     uuid primary key default gen_random_uuid(),
  business_name          text not null default 'Nazwa Farm',
  logo_url               text,
  website                text not null default 'https://nazwafarm.com',
  phone                  text,
  whatsapp               text,
  address                text,
  currency               text not null default 'AED' check (currency = 'AED'),
  timezone               text not null default 'Asia/Dubai',
  invoice_prefix         text not null default 'INV',
  invoice_number_format  text not null default '{prefix}-{YYMM}-{seq:4}',
  date_format            text not null default 'DD MMM YYYY',
  default_language       text not null default 'en' check (default_language in ('en', 'bn')),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- ============================================================
-- PROFILES (linked to auth.users)
-- ============================================================
create table profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  full_name    text,
  role         user_role not null default 'staff',
  active       boolean not null default true,
  business_id  uuid references business_settings (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ============================================================
-- DOC SEQUENCES (server-side gapless numbering)
-- ============================================================
create table doc_sequences (
  business_id  uuid not null references business_settings (id) on delete cascade,
  doc_type     doc_type not null,
  last_no      bigint not null default 0 check (last_no >= 0),
  primary key (business_id, doc_type)
);

-- ============================================================
-- CASH ACCOUNTS (before tables that reference them)
-- ============================================================
create table cash_accounts (
  id                    uuid primary key default gen_random_uuid(),
  business_id           uuid not null references business_settings (id) on delete cascade,
  name                  text not null,
  type                  account_type not null,
  opening_balance_fils  bigint not null default 0 check (opening_balance_fils >= 0),
  bank_name             text,
  account_no            text,
  active                boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (business_id, name)
);

-- ============================================================
-- CUSTOMERS
-- ============================================================
create table customers (
  id                     uuid primary key default gen_random_uuid(),
  business_id            uuid not null references business_settings (id) on delete cascade,
  code                   text not null,
  name                   text not null,
  shop_name              text,
  phone                  text,
  whatsapp               text,
  emirate                text,
  address                text,
  category               customer_category not null default 'other',
  opening_balance_fils   bigint not null default 0 check (opening_balance_fils >= 0),
  opening_balance_date   date,
  notes                  text,
  active                 boolean not null default true,
  created_by             uuid references auth.users (id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (business_id, code)
);

-- ============================================================
-- EMPLOYEES (archive-only; no hard delete)
-- ============================================================
create table employees (
  id                   uuid primary key default gen_random_uuid(),
  business_id          uuid not null references business_settings (id) on delete cascade,
  code                 text not null,
  full_name            text not null,
  phone                text,
  whatsapp             text,
  position             employee_position not null default 'other',
  joining_date         date not null,
  salary_type          salary_type not null default 'monthly',
  basic_salary_fils    bigint not null default 0 check (basic_salary_fils >= 0),
  payment_method       pay_method not null default 'cash',
  status               employee_status not null default 'active',
  notes                text,
  archived_at          timestamptz,
  created_by           uuid references auth.users (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (business_id, code)
);

-- ============================================================
-- PAYROLL RECORDS
-- net = basic + overtime + bonus + allowances + adjustments_net
--       - advance_deduction - other_deductions  (DB-enforced)
-- ============================================================
create table payroll_records (
  id                      uuid primary key default gen_random_uuid(),
  business_id             uuid not null references business_settings (id) on delete cascade,
  employee_id             uuid not null references employees (id),
  month                   smallint not null check (month between 1 and 12),
  year                    smallint not null check (year between 2000 and 2100),
  basic_fils              bigint not null default 0 check (basic_fils >= 0),
  overtime_fils           bigint not null default 0 check (overtime_fils >= 0),
  bonus_fils              bigint not null default 0 check (bonus_fils >= 0),
  allowances_fils         bigint not null default 0 check (allowances_fils >= 0),
  adjustments_net_fils    bigint not null default 0,
  advance_deduction_fils  bigint not null default 0 check (advance_deduction_fils >= 0),
  other_deductions_fils   bigint not null default 0 check (other_deductions_fils >= 0),
  net_salary_fils         bigint not null check (net_salary_fils >= 0),
  amount_paid_fils        bigint not null default 0 check (amount_paid_fils >= 0),
  status                  payroll_status not null default 'draft',
  approved_at             timestamptz,
  approved_by             uuid references auth.users (id),
  notes                   text,
  created_by              uuid references auth.users (id),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (business_id, employee_id, month, year),
  check (
    net_salary_fils = basic_fils + overtime_fils + bonus_fils + allowances_fils
                      + adjustments_net_fils - advance_deduction_fils - other_deductions_fils
  )
);

create table salary_payments (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references business_settings (id) on delete cascade,
  payroll_id        uuid not null references payroll_records (id),
  employee_id       uuid not null references employees (id),
  payment_date      date not null,
  amount_fils       bigint not null check (amount_fils > 0),
  method            pay_method not null default 'cash',
  cash_account_id   uuid references cash_accounts (id),
  notes             text,
  status            post_status not null default 'posted',
  reversed_at       timestamptz,
  reversed_by       uuid references auth.users (id),
  reverse_reason    text,
  created_by        uuid references auth.users (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table payroll_adjustments (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references business_settings (id) on delete cascade,
  payroll_id   uuid not null references payroll_records (id),
  type         adj_type not null,
  amount_fils  bigint not null check (amount_fils > 0),
  reason       text not null,
  status       post_status not null default 'posted',
  created_by   uuid references auth.users (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ============================================================
-- EMPLOYEE ADVANCES (deducted from payroll exactly once)
-- ============================================================
create table employee_advances (
  id                    uuid primary key default gen_random_uuid(),
  business_id           uuid not null references business_settings (id) on delete cascade,
  employee_id           uuid not null references employees (id),
  advance_date          date not null,
  amount_fils           bigint not null check (amount_fils > 0),
  method                pay_method not null default 'cash',
  cash_account_id       uuid references cash_accounts (id),
  notes                 text,
  status                advance_status not null default 'open',
  deducted_payroll_id   uuid references payroll_records (id),
  created_by            uuid references auth.users (id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ============================================================
-- SALES INVOICES
-- ============================================================
create table sales_invoices (
  id                       uuid primary key default gen_random_uuid(),
  business_id              uuid not null references business_settings (id) on delete cascade,
  invoice_no               text not null,
  invoice_date             date not null,
  customer_id              uuid not null references customers (id),
  subtotal_fils            bigint not null default 0 check (subtotal_fils >= 0),
  discount_fils            bigint not null default 0 check (discount_fils >= 0),
  additional_charges_fils  bigint not null default 0 check (additional_charges_fils >= 0),
  total_fils               bigint not null check (total_fils > 0),
  status                   invoice_status not null default 'draft',
  payment_status           payment_status not null default 'unpaid',
  paid_amount_fils         bigint not null default 0 check (paid_amount_fils >= 0),
  notes                    text,
  created_by               uuid references auth.users (id),
  posted_at                timestamptz,
  voided_at                timestamptz,
  void_reason              text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  unique (business_id, invoice_no),
  check (total_fils = subtotal_fils - discount_fils + additional_charges_fils)
);

create table sales_invoice_items (
  id               uuid primary key default gen_random_uuid(),
  invoice_id       uuid not null references sales_invoices (id) on delete cascade,
  item_name        text not null,
  quantity         numeric(12, 3) not null check (quantity > 0),
  unit             sale_unit not null default 'kg',
  unit_price_fils  bigint not null check (unit_price_fils >= 0),
  line_total_fils  bigint not null check (line_total_fils >= 0)
);

-- ============================================================
-- CUSTOMER PAYMENTS + ALLOCATIONS
-- ============================================================
create table customer_payments (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references business_settings (id) on delete cascade,
  payment_no        text not null,
  customer_id       uuid not null references customers (id),
  payment_date      date not null,
  amount_fils       bigint not null check (amount_fils > 0),
  method            pay_method not null default 'cash',
  cash_account_id   uuid references cash_accounts (id),
  reference_no      text,
  notes             text,
  status            post_status not null default 'posted',
  idempotency_key   uuid unique,
  reversed_at       timestamptz,
  reversed_by       uuid references auth.users (id),
  reverse_reason    text,
  created_by        uuid references auth.users (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (business_id, payment_no)
);

create table payment_allocations (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references business_settings (id) on delete cascade,
  payment_id    uuid not null references customer_payments (id) on delete cascade,
  invoice_id    uuid not null references sales_invoices (id),
  amount_fils   bigint not null check (amount_fils > 0),
  allocated_at  timestamptz not null default now(),
  unique (payment_id, invoice_id)
);

create table customer_adjustments (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references business_settings (id) on delete cascade,
  customer_id     uuid not null references customers (id),
  adj_date        date not null,
  type            adj_type not null,
  amount_fils     bigint not null check (amount_fils > 0),
  reason          text not null,
  status          post_status not null default 'posted',
  reversed_at     timestamptz,
  reversed_by     uuid references auth.users (id),
  reverse_reason  text,
  created_by      uuid references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ============================================================
-- EXPENSES
-- source='payroll' rows are cash-payment mirrors for salary payments;
-- the P&L engine counts payroll cost from payroll_records instead,
-- so salary is never expensed twice.
-- ============================================================
create table expenses (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references business_settings (id) on delete cascade,
  expense_no      text not null,
  expense_date    date not null,
  category        expense_category not null default 'other',
  amount_fils     bigint not null check (amount_fils > 0),
  method          pay_method not null default 'cash',
  cash_account_id uuid references cash_accounts (id),
  payee           text,
  description     text,
  reference_no    text,
  receipt_path    text,
  source          expense_source not null default 'manual',
  payroll_id      uuid references payroll_records (id),
  salary_payment_id uuid references salary_payments (id),
  status          post_status not null default 'posted',
  voided_at       timestamptz,
  voided_by       uuid references auth.users (id),
  void_reason     text,
  created_by      uuid references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (business_id, expense_no)
);

-- ============================================================
-- CASH TRANSACTIONS (every cash/bank movement)
-- ============================================================
create table cash_transactions (
  id                       uuid primary key default gen_random_uuid(),
  business_id              uuid not null references business_settings (id) on delete cascade,
  account_id               uuid not null references cash_accounts (id),
  txn_date                 date not null,
  direction                txn_direction not null,
  amount_fils              bigint not null check (amount_fils > 0),
  source                   txn_source not null,
  source_id                uuid,
  transfer_group           uuid,
  counterparty_account_id  uuid references cash_accounts (id),
  notes                    text,
  status                   post_status not null default 'posted',
  reversed_at              timestamptz,
  reverse_reason           text,
  created_by               uuid references auth.users (id),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- ============================================================
-- AUDIT LOGS (immutable — no update/delete anywhere)
-- ============================================================
create table audit_logs (
  id           bigint generated always as identity primary key,
  business_id  uuid,
  user_id      uuid references auth.users (id),
  action       text not null,
  entity_type  text not null,
  entity_id    text,
  before_data  jsonb,
  after_data   jsonb,
  created_at   timestamptz not null default now()
);

-- ============================================================
-- INDEXES
-- ============================================================
create index idx_customers_business_active on customers (business_id, active);
create index idx_customers_name on customers (business_id, name);

create index idx_invoices_business_date on sales_invoices (business_id, invoice_date);
create index idx_invoices_customer on sales_invoices (customer_id);
create index idx_invoices_status on sales_invoices (business_id, status);
create index idx_invoice_items_invoice on sales_invoice_items (invoice_id);

create index idx_payments_business_date on customer_payments (business_id, payment_date);
create index idx_payments_customer on customer_payments (customer_id);
create index idx_payments_account on customer_payments (cash_account_id);
create index idx_alloc_invoice on payment_allocations (invoice_id);
create index idx_alloc_payment on payment_allocations (payment_id);

create index idx_adj_customer_date on customer_adjustments (business_id, customer_id, adj_date);

create index idx_expenses_business_date on expenses (business_id, expense_date);
create index idx_expenses_category on expenses (business_id, category);
create index idx_expenses_account on expenses (cash_account_id);
create index idx_expenses_payroll on expenses (payroll_id);
create index idx_expenses_salary_payment on expenses (salary_payment_id);

create index idx_employees_business_status on employees (business_id, status);

create index idx_advances_employee_status on employee_advances (business_id, employee_id, status);
create index idx_advances_payroll on employee_advances (deducted_payroll_id);

create index idx_payroll_month on payroll_records (business_id, year, month);
create index idx_payroll_employee on payroll_records (employee_id);
create index idx_salary_payments_payroll on salary_payments (payroll_id);
create index idx_salary_payments_employee on salary_payments (employee_id);
create index idx_salary_payments_date on salary_payments (business_id, payment_date);
create index idx_salary_payments_account on salary_payments (cash_account_id);
create index idx_payroll_adj_payroll on payroll_adjustments (payroll_id);

create index idx_cash_tx_account_date on cash_transactions (business_id, account_id, txn_date);
create index idx_cash_tx_source on cash_transactions (source, source_id);
create index idx_cash_tx_group on cash_transactions (transfer_group);

create index idx_audit_business_time on audit_logs (business_id, created_at);

-- ============================================================
-- updated_at maintenance
-- ============================================================
create or replace function fn_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'business_settings','profiles','cash_accounts','customers','employees',
    'payroll_records','salary_payments','payroll_adjustments','employee_advances',
    'sales_invoices','sales_invoice_items','customer_payments','payment_allocations',
    'customer_adjustments','expenses','cash_transactions'
  ] loop
    execute format('create trigger trg_touch_%s before update on %I for each row execute function fn_touch_updated_at()', t, t);
  end loop;
end $$;

commit;
