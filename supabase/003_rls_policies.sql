-- ============================================================
-- NAZWA FARM — 003_rls_policies.sql
-- Row Level Security: single business, ADMIN + STAFF roles.
-- Run AFTER 002_functions_triggers.sql.
--
-- Model:
--  * Every business row is visible only to that business's users.
--  * STAFF: can read business data, insert customers, create
--    invoices/payments/expenses ONLY via RPC functions (which check
--    role server-side). No direct financial writes, no deletes.
--  * ADMIN: master-data management (settings, accounts, employees,
--    adjustments). Financial posting always goes through RPCs.
--  * audit_logs: admin read-only; inserts happen via triggers.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- Enable RLS everywhere
-- ------------------------------------------------------------
alter table business_settings   enable row level security;
alter table profiles            enable row level security;
alter table doc_sequences       enable row level security;
alter table cash_accounts       enable row level security;
alter table customers           enable row level security;
alter table employees           enable row level security;
alter table payroll_records     enable row level security;
alter table salary_payments     enable row level security;
alter table payroll_adjustments enable row level security;
alter table employee_advances   enable row level security;
alter table sales_invoices      enable row level security;
alter table sales_invoice_items enable row level security;
alter table customer_payments   enable row level security;
alter table payment_allocations enable row level security;
alter table customer_adjustments enable row level security;
alter table expenses            enable row level security;
alter table cash_transactions   enable row level security;
alter table audit_logs          enable row level security;

-- ------------------------------------------------------------
-- business_settings
-- ------------------------------------------------------------
create policy bs_select on business_settings
for select to authenticated
using (id = fn_current_business_id());

create policy bs_insert on business_settings
for insert to authenticated
with check (fn_is_admin());

create policy bs_update on business_settings
for update to authenticated
using (fn_is_admin())
with check (id = fn_current_business_id());

-- ------------------------------------------------------------
-- profiles (created server-side by the signup trigger)
-- ------------------------------------------------------------
create policy pf_select on profiles
for select to authenticated
using (id = auth.uid() or fn_is_admin());

create policy pf_update on profiles
for update to authenticated
using (fn_is_admin())
with check (true);

-- ------------------------------------------------------------
-- doc_sequences (read-only for clients; RPCs manage numbering)
-- ------------------------------------------------------------
create policy ds_select on doc_sequences
for select to authenticated
using (business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- cash_accounts (admin manages)
-- ------------------------------------------------------------
create policy ca_select on cash_accounts
for select to authenticated
using (business_id = fn_current_business_id());

create policy ca_insert on cash_accounts
for insert to authenticated
with check (fn_is_admin() and business_id = fn_current_business_id());

create policy ca_update on cash_accounts
for update to authenticated
using (fn_is_admin())
with check (business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- customers (staff may add; edit is admin)
-- ------------------------------------------------------------
create policy cu_select on customers
for select to authenticated
using (business_id = fn_current_business_id());

create policy cu_insert on customers
for insert to authenticated
with check (business_id = fn_current_business_id());

create policy cu_update on customers
for update to authenticated
using (fn_is_admin())
with check (business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- employees (admin only writes; archive instead of delete)
-- ------------------------------------------------------------
create policy em_select on employees
for select to authenticated
using (business_id = fn_current_business_id());

create policy em_insert on employees
for insert to authenticated
with check (fn_is_admin() and business_id = fn_current_business_id());

create policy em_update on employees
for update to authenticated
using (fn_is_admin())
with check (business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- sales_invoices (read only for clients; posting via RPC; admin update)
-- ------------------------------------------------------------
create policy si_select on sales_invoices
for select to authenticated
using (business_id = fn_current_business_id());

create policy si_update on sales_invoices
for update to authenticated
using (fn_is_admin())
with check (business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- sales_invoice_items (read via owning invoice's business)
-- ------------------------------------------------------------
create policy it_select on sales_invoice_items
for select to authenticated
using (
  exists (
    select 1 from sales_invoices si
    where si.id = invoice_id and si.business_id = fn_current_business_id()
  )
);

-- ------------------------------------------------------------
-- customer_payments / payment_allocations (read only; writes via RPC)
-- ------------------------------------------------------------
create policy cp_select on customer_payments
for select to authenticated
using (business_id = fn_current_business_id());

create policy al_select on payment_allocations
for select to authenticated
using (business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- customer_adjustments (admin writes; affects customer ledger)
-- ------------------------------------------------------------
create policy ad_select on customer_adjustments
for select to authenticated
using (business_id = fn_current_business_id());

create policy ad_insert on customer_adjustments
for insert to authenticated
with check (fn_is_admin() and business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- expenses (staff may add via RPC; direct insert allowed for own
-- drafts only via admin — kept admin to prevent unvalidated posts)
-- ------------------------------------------------------------
create policy ex_select on expenses
for select to authenticated
using (business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- employee_advances / payroll / salary payments (read only)
-- ------------------------------------------------------------
create policy ea_select on employee_advances
for select to authenticated
using (business_id = fn_current_business_id());

create policy pr_select on payroll_records
for select to authenticated
using (business_id = fn_current_business_id());

create policy sp_select on salary_payments
for select to authenticated
using (business_id = fn_current_business_id());

create policy pa_select on payroll_adjustments
for select to authenticated
using (business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- cash_transactions (read only; writes via RPC)
-- ------------------------------------------------------------
create policy ct_select on cash_transactions
for select to authenticated
using (business_id = fn_current_business_id());

-- ------------------------------------------------------------
-- audit_logs (admin read; trigger-inserted; immutable)
-- ------------------------------------------------------------
create policy au_select on audit_logs
for select to authenticated
using (fn_is_admin());

create policy au_insert on audit_logs
for insert to authenticated
with check (true);

commit;
