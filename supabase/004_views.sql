-- ============================================================
-- NAZWA FARM — 004_views.sql
-- Aggregation views for dashboard, due ledger, cash flow, payroll.
-- security_invoker = true → caller's RLS applies to base tables.
-- Run AFTER 003_rls_policies.sql.
--
-- Accounting conventions:
--  * Customer due = opening + posted sales + debit adjustments
--    - ALL posted payments (allocated + unallocated credit) - credit adjustments.
--    Unallocated credit is also exposed separately.
--  * Accrual P&L: sales by invoice_date; manual expenses by expense_date;
--    payroll cost = approved payroll net by payroll month.
--  * Cash flow: only cash_transactions; internal transfers excluded from net.
-- ============================================================

begin;

-- ============================================================
-- Customer due summary
-- ============================================================
create view vw_customer_due with (security_invoker = true) as
select
  c.id as customer_id,
  c.business_id,
  c.code,
  c.name,
  c.shop_name,
  c.category,
  c.active,
  c.opening_balance_fils,
  coalesce(s.sales_fils, 0)                 as sales_fils,
  coalesce(p.received_fils, 0)              as received_fils,
  coalesce(pu.unallocated_fils, 0)          as unallocated_credit_fils,
  coalesce(a.debit_fils, 0)                 as debit_fils,
  coalesce(a.credit_fils, 0)                as credit_fils,
  c.opening_balance_fils
    + coalesce(s.sales_fils, 0)
    + coalesce(a.debit_fils, 0)
    - coalesce(p.received_fils, 0)
    - coalesce(a.credit_fils, 0)            as current_due_fils,
  s.last_purchase_date,
  p.last_payment_date,
  ou.oldest_unpaid_date,
  case when ou.oldest_unpaid_date is not null
       then ((now() at time zone 'Asia/Dubai')::date - ou.oldest_unpaid_date)
  end as days_outstanding
from customers c
left join (
  select customer_id, sum(total_fils) as sales_fils, max(invoice_date) as last_purchase_date
  from sales_invoices where status = 'posted' group by customer_id
) s on s.customer_id = c.id
left join (
  select customer_id, sum(amount_fils) as received_fils, max(payment_date) as last_payment_date
  from customer_payments where status = 'posted' group by customer_id
) p on p.customer_id = c.id
left join (
  select cp.customer_id,
         sum(cp.amount_fils - coalesce((
           select sum(pa.amount_fils) from payment_allocations pa where pa.payment_id = cp.id
         ), 0)) as unallocated_fils
  from customer_payments cp where cp.status = 'posted' group by cp.customer_id
) pu on pu.customer_id = c.id
left join (
  select customer_id,
         sum(case when type = 'debit' then amount_fils else 0 end) as debit_fils,
         sum(case when type = 'credit' then amount_fils else 0 end) as credit_fils
  from customer_adjustments where status = 'posted' group by customer_id
) a on a.customer_id = c.id
left join (
  select customer_id, min(invoice_date) as oldest_unpaid_date
  from sales_invoices
  where status = 'posted' and total_fils > paid_amount_fils
  group by customer_id
) ou on ou.customer_id = c.id;

-- ============================================================
-- Invoice outstanding (for allocation screens)
-- ============================================================
create view vw_invoice_outstanding with (security_invoker = true) as
select
  id, business_id, invoice_no, invoice_date, customer_id,
  total_fils, paid_amount_fils,
  greatest(total_fils - paid_amount_fils, 0) as outstanding_fils
from sales_invoices
where status = 'posted';

-- ============================================================
-- Cash account balances
-- ============================================================
create view vw_cash_account_balance with (security_invoker = true) as
select
  a.id, a.business_id, a.name, a.type, a.active,
  a.opening_balance_fils,
  coalesce(t.inflow_fils, 0)  as inflow_fils,
  coalesce(t.outflow_fils, 0) as outflow_fils,
  a.opening_balance_fils + coalesce(t.inflow_fils, 0) - coalesce(t.outflow_fils, 0) as balance_fils
from cash_accounts a
left join (
  select account_id,
         sum(case when direction = 'in'  then amount_fils else 0 end) as inflow_fils,
         sum(case when direction = 'out' then amount_fils else 0 end) as outflow_fils
  from cash_transactions where status = 'posted' group by account_id
) t on t.account_id = a.id;

-- ============================================================
-- Monthly P&L (accrual)
-- ============================================================
create view vw_monthly_pnl with (security_invoker = true) as
with c as (
  select (now() at time zone 'Asia/Dubai')::date as today
), bounds as (
  select
    least(
      least(
        coalesce((select min(invoice_date) from sales_invoices), today),
        coalesce((select min(expense_date) from expenses), today),
        coalesce((select make_date(min(year)::int, min(month)::int, 1) from payroll_records), today)
      ),
      today
    ) as start_d,
    today as end_d
  from c
), m as (
  select generate_series(
    date_trunc('month', start_d::timestamp),
    date_trunc('month', end_d::timestamp),
    interval '1 month'
  )::date as month_start
  from bounds
)
select
  m.month_start,
  coalesce(s.sales_fils, 0)    as sales_fils,
  coalesce(e.expense_fils, 0)  as manual_expense_fils,
  coalesce(p.payroll_fils, 0)  as payroll_expense_fils,
  coalesce(s.sales_fils, 0) - coalesce(e.expense_fils, 0) - coalesce(p.payroll_fils, 0) as profit_fils
from m
left join (
  select date_trunc('month', invoice_date)::date as ms, sum(total_fils) as sales_fils
  from sales_invoices where status = 'posted' group by 1
) s on s.ms = m.month_start
left join (
  select date_trunc('month', expense_date)::date as ms, sum(amount_fils) as expense_fils
  from expenses where status = 'posted' and source = 'manual' group by 1
) e on e.ms = m.month_start
left join (
  select make_date(year::int, month::int, 1) as ms, sum(net_salary_fils) as payroll_fils
  from payroll_records where status in ('approved', 'partial', 'paid') group by 1
) p on p.ms = m.month_start;

-- ============================================================
-- Monthly cash flow (internal transfers excluded from net)
-- ============================================================
create view vw_cash_flow_monthly with (security_invoker = true) as
with bounds as (
  select
    least(
      coalesce((select min(txn_date) from cash_transactions), (now() at time zone 'Asia/Dubai')::date),
      (now() at time zone 'Asia/Dubai')::date
    ) as start_d,
    (now() at time zone 'Asia/Dubai')::date as end_d
), m as (
  select generate_series(
    date_trunc('month', start_d::timestamp),
    date_trunc('month', end_d::timestamp),
    interval '1 month'
  )::date as month_start
  from bounds
)
select
  m.month_start,
  coalesce(sum(ct.amount_fils) filter (where ct.direction = 'in'  and ct.source not in ('transfer_in')), 0)  as inflow_fils,
  coalesce(sum(ct.amount_fils) filter (where ct.direction = 'out' and ct.source not in ('transfer_out')), 0) as outflow_fils,
  coalesce(sum(ct.amount_fils) filter (where ct.source = 'transfer_in'), 0)  as transfer_in_fils,
  coalesce(sum(ct.amount_fils) filter (where ct.source = 'transfer_out'), 0) as transfer_out_fils,
  coalesce(sum(ct.amount_fils) filter (where ct.direction = 'in'  and ct.source not in ('transfer_in')), 0)
    - coalesce(sum(ct.amount_fils) filter (where ct.direction = 'out' and ct.source not in ('transfer_out')), 0) as net_fils
from m
left join cash_transactions ct
  on date_trunc('month', ct.txn_date)::date = m.month_start and ct.status = 'posted'
group by m.month_start;

-- ============================================================
-- Payroll month summary (approved and beyond)
-- ============================================================
create view vw_payroll_month with (security_invoker = true) as
select
  make_date(pr.year::int, pr.month::int, 1) as month_start,
  pr.month,
  pr.year,
  count(*)                          as employees_count,
  sum(pr.basic_fils)                as basic_fils,
  sum(pr.overtime_fils)             as overtime_fils,
  sum(pr.bonus_fils)                as bonus_fils,
  sum(pr.allowances_fils)           as allowances_fils,
  sum(pr.adjustments_net_fils)      as adjustments_net_fils,
  sum(pr.advance_deduction_fils)    as advance_deduction_fils,
  sum(pr.other_deductions_fils)     as other_deductions_fils,
  sum(pr.net_salary_fils)           as net_salary_fils,
  sum(pr.amount_paid_fils)          as paid_fils,
  sum(pr.net_salary_fils - pr.amount_paid_fils) as outstanding_fils
from payroll_records pr
where pr.status in ('approved', 'partial', 'paid')
group by pr.month, pr.year;

-- ============================================================
-- Payroll employee rows (approved and beyond)
-- ============================================================
create view vw_payroll_employee with (security_invoker = true) as
select
  pr.id as payroll_id,
  pr.business_id,
  pr.month,
  pr.year,
  e.id as employee_id,
  e.code,
  e.full_name,
  e.position,
  e.status as employee_status,
  pr.basic_fils,
  pr.overtime_fils,
  pr.bonus_fils,
  pr.allowances_fils,
  pr.adjustments_net_fils,
  pr.advance_deduction_fils,
  pr.other_deductions_fils,
  pr.net_salary_fils,
  pr.amount_paid_fils,
  pr.net_salary_fils - pr.amount_paid_fils as outstanding_fils,
  pr.status,
  pr.notes,
  pr.approved_at
from payroll_records pr
join employees e on e.id = pr.employee_id
where pr.status in ('approved', 'partial', 'paid');

-- ============================================================
-- Employee lifetime salary due
-- ============================================================
create view vw_employee_salary_due with (security_invoker = true) as
select
  e.id as employee_id,
  e.business_id,
  e.code,
  e.full_name,
  e.position,
  e.status as employee_status,
  coalesce(sum(pr.net_salary_fils) filter (where pr.status in ('approved', 'partial', 'paid')), 0)    as total_net_fils,
  coalesce(sum(pr.amount_paid_fils) filter (where pr.status in ('approved', 'partial', 'paid')), 0)   as total_paid_fils,
  coalesce(sum(pr.net_salary_fils - pr.amount_paid_fils) filter (where pr.status in ('approved', 'partial', 'paid')), 0) as outstanding_fils,
  coalesce((
    select sum(av.amount_fils) from employee_advances av
    where av.employee_id = e.id and av.status = 'open'
  ), 0) as open_advances_fils
from employees e
left join payroll_records pr on pr.employee_id = e.id
group by e.id;

commit;
