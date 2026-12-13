-- ============================================================
-- NAZWA FARM — 002_functions_triggers.sql
-- Triggers, helpers and transactional RPC functions.
-- Run AFTER 001_schema.sql.
--
-- Design rules:
--  * The browser never posts financial totals; every write RPC
--    recalculates amounts server-side inside one transaction.
--  * Every RPC starts with an active-user / admin assertion, so the
--    default EXECUTE grant is safe: anon/guests fail immediately.
--  * Reversals create reversed rows / voids; posted data is never
--    silently mutated. All changes land in audit_logs via triggers.
-- ============================================================

begin;

-- ============================================================
-- HELPERS (SECURITY DEFINER — used by RPCs and RLS policies)
-- ============================================================
create or replace function fn_current_profile() returns profiles
language sql stable security definer set search_path = public as $$
  select * from profiles where id = auth.uid();
$$;

create or replace function fn_current_business_id() returns uuid
language sql stable security definer set search_path = public as $$
  select business_id from profiles where id = auth.uid();
$$;

create or replace function fn_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and active);
$$;

create or replace function fn_assert_active_user() returns uuid
language plpgsql security definer set search_path = public as $$
declare r profiles;
begin
  select * into r from profiles where id = auth.uid();
  if r.id is null then raise exception 'NO_PROFILE'; end if;
  if not r.active then raise exception 'INACTIVE_USER'; end if;
  if r.business_id is null then raise exception 'NO_BUSINESS'; end if;
  return r.business_id;
end;
$$;

create or replace function fn_assert_admin() returns uuid
language plpgsql security definer set search_path = public as $$
declare v_business uuid;
begin
  v_business := fn_assert_active_user();
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then
    raise exception 'FORBIDDEN_ADMIN_ONLY';
  end if;
  return v_business;
end;
$$;

-- ============================================================
-- AUDIT LOG (immutable; populated by triggers)
-- ============================================================
create or replace function fn_write_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb := case when TG_OP = 'INSERT' then null else to_jsonb(old) end;
  v_new jsonb := case when TG_OP = 'DELETE' then null else to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_business uuid := nullif(v_row ->> 'business_id', '')::uuid;
begin
  if v_business is null and TG_TABLE_NAME = 'sales_invoice_items' then
    select si.business_id into v_business
    from sales_invoices si where si.id = nullif(v_row ->> 'invoice_id', '')::uuid;
  end if;
  insert into audit_logs (business_id, user_id, action, entity_type, entity_id, before_data, after_data)
  values (v_business, auth.uid(), TG_OP, TG_TABLE_NAME, v_row ->> 'id', v_old, v_new);
  if TG_OP = 'DELETE' then return old; else return new; end if;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'business_settings','profiles','customers','sales_invoices','sales_invoice_items',
    'customer_payments','payment_allocations','customer_adjustments','expenses',
    'employees','employee_advances','payroll_records','salary_payments',
    'payroll_adjustments','cash_accounts','cash_transactions'
  ] loop
    execute format(
      'create trigger trg_audit_%s after insert or update or delete on %I
       for each row execute function fn_write_audit()', t, t);
  end loop;
end $$;

-- ============================================================
-- DOC NUMBERING (gapless per business; rolls back with the txn)
-- ============================================================
create or replace function fn_next_doc_no(p_business uuid, p_type doc_type, p_prefix text, p_pad int default 4)
returns text
language plpgsql security definer set search_path = public as $$
declare v_no bigint; v_ym text;
begin
  insert into doc_sequences (business_id, doc_type, last_no)
  values (p_business, p_type, 1)
  on conflict (business_id, doc_type) do update set last_no = doc_sequences.last_no + 1
  returning last_no into v_no;
  v_ym := to_char(now() at time zone 'Asia/Dubai', 'YYMM');
  return p_prefix || '-' || v_ym || '-' || lpad(v_no::text, p_pad, '0');
end;
$$;

-- ============================================================
-- RECOMPUTE TRIGGERS
-- ============================================================

-- Invoice paid amount / payment status from posted-payment allocations
create or replace function fn_recompute_invoice_payment() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_invoice uuid := case when TG_OP = 'DELETE' then old.invoice_id else new.invoice_id end;
  v_paid bigint;
  r sales_invoices;
begin
  select coalesce(sum(pa.amount_fils), 0) into v_paid
  from payment_allocations pa
  join customer_payments cp on cp.id = pa.payment_id and cp.status = 'posted'
  where pa.invoice_id = v_invoice;

  select * into r from sales_invoices where id = v_invoice;
  update sales_invoices
     set paid_amount_fils = v_paid,
         payment_status = case
           when v_paid >= r.total_fils then 'paid'::payment_status
           when v_paid > 0 then 'partial'::payment_status
           else 'unpaid'::payment_status end
   where id = v_invoice;
  return coalesce(new, old);
end;
$$;

create trigger trg_recompute_invoice_payment
after insert or update or delete on payment_allocations
for each row execute function fn_recompute_invoice_payment();

-- Payroll amount paid / status from posted salary payments
create or replace function fn_recompute_payroll_paid() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_payroll uuid := case when TG_OP = 'DELETE' then old.payroll_id else new.payroll_id end;
  v_paid bigint;
  r payroll_records;
begin
  select coalesce(sum(amount_fils), 0) into v_paid
  from salary_payments where payroll_id = v_payroll and status = 'posted';

  select * into r from payroll_records where id = v_payroll;
  update payroll_records set amount_paid_fils = v_paid where id = v_payroll;

  if r.status in ('approved', 'partial', 'paid') then
    update payroll_records set status =
      case
        when v_paid >= r.net_salary_fils then 'paid'::payroll_status
        when v_paid > 0 then 'partial'::payroll_status
        else 'approved'::payroll_status end
    where id = v_payroll;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger trg_recompute_payroll_paid
after insert or update or delete on salary_payments
for each row execute function fn_recompute_payroll_paid();

-- Payroll adjustments net -> adjustments_net_fils + net recompute
create or replace function fn_recompute_payroll_adj() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_payroll uuid := case when TG_OP = 'DELETE' then old.payroll_id else new.payroll_id end;
  v_adj bigint;
  r payroll_records;
begin
  select coalesce(sum(case when type = 'credit' then amount_fils else -amount_fils end), 0)
    into v_adj
  from payroll_adjustments where payroll_id = v_payroll and status = 'posted';

  select * into r from payroll_records where id = v_payroll;
  update payroll_records
     set adjustments_net_fils = v_adj,
         net_salary_fils = r.basic_fils + r.overtime_fils + r.bonus_fils + r.allowances_fils
                           + v_adj - r.advance_deduction_fils - r.other_deductions_fils
   where id = v_payroll;
  return coalesce(new, old);
end;
$$;

create trigger trg_recompute_payroll_adj
after insert or update or delete on payroll_adjustments
for each row execute function fn_recompute_payroll_adj();

-- Advance deduction recompute from linked advances (source of truth)
create or replace function fn_recompute_advance_deduction(p_payroll uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_sum bigint; r payroll_records;
begin
  select coalesce(sum(amount_fils), 0) into v_sum
  from employee_advances where deducted_payroll_id = p_payroll and status = 'deducted';

  select * into r from payroll_records where id = p_payroll;
  update payroll_records
     set advance_deduction_fils = v_sum,
         net_salary_fils = r.basic_fils + r.overtime_fils + r.bonus_fils + r.allowances_fils
                           + r.adjustments_net_fils - v_sum - r.other_deductions_fils
   where id = p_payroll;
end;
$$;

-- ============================================================
-- FIRST USER -> ADMIN  (on auth.users insert)
-- ============================================================
create or replace function fn_handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_business uuid; v_role user_role; v_name text;
begin
  select id into v_business from business_settings order by created_at limit 1;
  if v_business is null then
    insert into business_settings (business_name) values ('Nazwa Farm')
    returning id into v_business;
  end if;

  if not exists (select 1 from profiles where role = 'admin') then
    v_role := 'admin';
  else
    v_role := 'staff';
  end if;
  v_name := coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1));

  insert into profiles (id, full_name, role, active, business_id)
  values (new.id, v_name, v_role, v_role = 'admin', v_business);
  return new;
end;
$$;

create trigger trg_on_auth_user_created
after insert on auth.users
for each row execute function fn_handle_new_user();

-- ============================================================
-- INVOICE RPCs
-- ============================================================
create or replace function rpc_create_sales_invoice(
  p_customer_id uuid,
  p_invoice_date date,
  p_items jsonb,
  p_discount_fils bigint default 0,
  p_additional_charges_fils bigint default 0,
  p_notes text default null,
  p_post boolean default true
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_business uuid;
  v_subtotal bigint := 0;
  v_total bigint;
  v_invoice uuid;
  v_no text;
  v_prefix text;
  v_status invoice_status;
  v_posted timestamptz;
  v_item jsonb;
  v_qty numeric;
  v_price bigint;
begin
  v_business := fn_assert_active_user();

  if not exists (select 1 from customers where id = p_customer_id and business_id = v_business) then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'NO_ITEMS';
  end if;
  if p_discount_fils < 0 or p_additional_charges_fils < 0 then
    raise exception 'INVALID_AMOUNT';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::numeric;
    v_price := (v_item ->> 'unit_price_fils')::bigint;
    if v_qty is null or v_qty <= 0 or v_price is null or v_price < 0
       or coalesce(v_item ->> 'item_name', '') = '' then
      raise exception 'INVALID_ITEM';
    end if;
    v_subtotal := v_subtotal + round(v_qty * v_price)::bigint;
  end loop;

  v_total := v_subtotal - p_discount_fils + p_additional_charges_fils;
  if v_total <= 0 then raise exception 'INVALID_TOTAL'; end if;

  select invoice_prefix into v_prefix from business_settings where id = v_business;
  v_no := fn_next_doc_no(v_business, 'invoice', v_prefix);

  if coalesce(p_post, true) then
    v_status := 'posted'; v_posted := now();
  else
    v_status := 'draft';
  end if;

  insert into sales_invoices (
    business_id, invoice_no, invoice_date, customer_id,
    subtotal_fils, discount_fils, additional_charges_fils, total_fils,
    status, payment_status, paid_amount_fils, notes, created_by, posted_at
  ) values (
    v_business, v_no, p_invoice_date, p_customer_id,
    v_subtotal, p_discount_fils, p_additional_charges_fils, v_total,
    v_status, 'unpaid', 0, p_notes, auth.uid(), v_posted
  ) returning id into v_invoice;

  insert into sales_invoice_items (invoice_id, item_name, quantity, unit, unit_price_fils, line_total_fils)
  select v_invoice,
         i.value ->> 'item_name',
         (i.value ->> 'quantity')::numeric,
         coalesce((i.value ->> 'unit')::sale_unit, 'kg'),
         (i.value ->> 'unit_price_fils')::bigint,
         round((i.value ->> 'quantity')::numeric * (i.value ->> 'unit_price_fils')::bigint)::bigint
  from jsonb_array_elements(p_items) i;

  return jsonb_build_object('id', v_invoice, 'invoice_no', v_no,
    'subtotal_fils', v_subtotal, 'total_fils', v_total, 'status', v_status);
end;
$$;

create or replace function rpc_void_sales_invoice(p_invoice_id uuid, p_reason text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; r sales_invoices;
begin
  v_business := fn_assert_admin();

  select * into r from sales_invoices
  where id = p_invoice_id and business_id = v_business for update;
  if not found then raise exception 'INVOICE_NOT_FOUND'; end if;
  if r.status <> 'posted' then raise exception 'INVOICE_NOT_POSTED'; end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'REASON_REQUIRED'; end if;
  if exists (select 1 from payment_allocations where invoice_id = p_invoice_id) then
    raise exception 'INVOICE_HAS_ALLOCATIONS';
  end if;

  update sales_invoices
     set status = 'void', voided_at = now(), void_reason = p_reason
   where id = p_invoice_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- CUSTOMER PAYMENT RPCs
-- ============================================================
-- Shared validation for cash/bank accounts; returns account type.
create or replace function fn_validate_cash_account(
  p_business uuid, p_account uuid, p_method pay_method
) returns account_type
language plpgsql security definer set search_path = public as $$
declare v_type account_type;
begin
  if p_method in ('cash', 'bank') then
    if p_account is null then raise exception 'ACCOUNT_REQUIRED'; end if;
    select type into v_type from cash_accounts
    where id = p_account and business_id = p_business and active;
    if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
    if (p_method = 'cash' and v_type <> 'cash') or (p_method = 'bank' and v_type <> 'bank') then
      raise exception 'ACCOUNT_TYPE_MISMATCH';
    end if;
  end if;
  return v_type;
end;
$$;

create or replace function rpc_record_customer_payment(
  p_customer_id uuid,
  p_payment_date date,
  p_amount_fils bigint,
  p_method pay_method default 'cash',
  p_cash_account_id uuid default null,
  p_reference_no text default null,
  p_notes text default null,
  p_allocations jsonb default '[]'::jsonb,
  p_idempotency_key uuid default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_business uuid;
  v_payment uuid;
  v_no text;
  v_item jsonb;
  v_alloc_sum bigint := 0;
  v_inv_id uuid;
  v_amt bigint;
  r_inv sales_invoices;
  v_existing jsonb;
begin
  v_business := fn_assert_active_user();

  if p_idempotency_key is not null then
    select jsonb_build_object('id', cp.id, 'payment_no', cp.payment_no, 'duplicate', true)
      into v_existing
    from customer_payments cp
    where cp.business_id = v_business and cp.idempotency_key = p_idempotency_key;
    if found then return v_existing; end if;
  end if;

  if p_amount_fils is null or p_amount_fils <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if not exists (select 1 from customers where id = p_customer_id and business_id = v_business) then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;
  perform fn_validate_cash_account(v_business, p_cash_account_id, p_method);

  select coalesce(sum((a.value ->> 'amount_fils')::bigint), 0) into v_alloc_sum
  from jsonb_array_elements(coalesce(p_allocations, '[]'::jsonb)) a;
  if v_alloc_sum > p_amount_fils then raise exception 'ALLOCATION_EXCEEDS_PAYMENT'; end if;

  v_no := fn_next_doc_no(v_business, 'payment', 'PAY');

  insert into customer_payments (
    business_id, payment_no, customer_id, payment_date, amount_fils,
    method, cash_account_id, reference_no, notes, status, idempotency_key, created_by
  ) values (
    v_business, v_no, p_customer_id, p_payment_date, p_amount_fils,
    p_method, p_cash_account_id, p_reference_no, p_notes, 'posted', p_idempotency_key, auth.uid()
  ) returning id into v_payment;

  for v_item in select * from jsonb_array_elements(coalesce(p_allocations, '[]'::jsonb)) loop
    v_inv_id := (v_item ->> 'invoice_id')::uuid;
    v_amt := (v_item ->> 'amount_fils')::bigint;
    if v_inv_id is null or v_amt is null or v_amt <= 0 then raise exception 'INVALID_ALLOCATION'; end if;

    select * into r_inv from sales_invoices
    where id = v_inv_id and business_id = v_business
      and customer_id = p_customer_id and status = 'posted'
    for update;
    if not found then raise exception 'INVOICE_NOT_FOUND'; end if;
    if r_inv.total_fils - r_inv.paid_amount_fils < v_amt then
      raise exception 'ALLOCATION_EXCEEDS_DUE';
    end if;

    insert into payment_allocations (business_id, payment_id, invoice_id, amount_fils)
    values (v_business, v_payment, v_inv_id, v_amt);
  end loop;

  if p_cash_account_id is not null then
    insert into cash_transactions (
      business_id, account_id, txn_date, direction, amount_fils,
      source, source_id, notes, created_by
    ) values (
      v_business, p_cash_account_id, p_payment_date, 'in', p_amount_fils,
      'customer_payment', v_payment,
      'Customer payment ' || v_no, auth.uid()
    );
  end if;

  return jsonb_build_object('id', v_payment, 'payment_no', v_no,
    'allocated_fils', v_alloc_sum, 'unallocated_fils', p_amount_fils - v_alloc_sum);
end;
$$;

create or replace function rpc_allocate_payment(p_payment_id uuid, p_allocations jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_business uuid;
  r customer_payments%rowtype;
  v_alloc_sum bigint := 0;
  v_item jsonb;
  v_inv_id uuid;
  v_amt bigint;
  r_inv sales_invoices;
begin
  v_business := fn_assert_active_user();

  select * into r from customer_payments cp
  where cp.id = p_payment_id and cp.business_id = v_business and cp.status = 'posted'
  for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;

  select coalesce(sum(amount_fils), 0) into v_alloc_sum
  from payment_allocations where payment_id = p_payment_id;

  v_alloc_sum := v_alloc_sum + coalesce((select sum((a.value ->> 'amount_fils')::bigint)
    from jsonb_array_elements(coalesce(p_allocations, '[]'::jsonb)) a), 0);
  if v_alloc_sum > r.amount_fils then raise exception 'ALLOCATION_EXCEEDS_PAYMENT'; end if;

  for v_item in select * from jsonb_array_elements(coalesce(p_allocations, '[]'::jsonb)) loop
    v_inv_id := (v_item ->> 'invoice_id')::uuid;
    v_amt := (v_item ->> 'amount_fils')::bigint;
    if v_inv_id is null or v_amt is null or v_amt <= 0 then raise exception 'INVALID_ALLOCATION'; end if;

    select * into r_inv from sales_invoices
    where id = v_inv_id and business_id = v_business
      and customer_id = r.customer_id and status = 'posted'
    for update;
    if not found then raise exception 'INVOICE_NOT_FOUND'; end if;
    if r_inv.total_fils - r_inv.paid_amount_fils < v_amt then
      raise exception 'ALLOCATION_EXCEEDS_DUE';
    end if;

    insert into payment_allocations (business_id, payment_id, invoice_id, amount_fils)
    values (v_business, p_payment_id, v_inv_id, v_amt)
    on conflict (payment_id, invoice_id) do update
      set amount_fils = payment_allocations.amount_fils + excluded.amount_fils;
  end loop;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function rpc_deallocate_payment(p_payment_id uuid, p_invoice_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid;
begin
  v_business := fn_assert_admin();
  delete from payment_allocations
  where payment_id = p_payment_id and invoice_id = p_invoice_id
    and business_id = v_business;
  if not found then raise exception 'ALLOCATION_NOT_FOUND'; end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function rpc_reverse_customer_payment(p_payment_id uuid, p_reason text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; r customer_payments;
begin
  v_business := fn_assert_admin();

  select * into r from customer_payments
  where id = p_payment_id and business_id = v_business for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if r.status <> 'posted' then raise exception 'PAYMENT_NOT_POSTED'; end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'REASON_REQUIRED'; end if;

  delete from payment_allocations where payment_id = p_payment_id;

  update customer_payments
     set status = 'reversed', reversed_at = now(), reversed_by = auth.uid(),
         reverse_reason = p_reason
   where id = p_payment_id;

  update cash_transactions
     set status = 'reversed', reversed_at = now(), reverse_reason = p_reason
   where source = 'customer_payment' and source_id = p_payment_id and status = 'posted';

  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- CUSTOMER ADJUSTMENT RPC
-- ============================================================
create or replace function rpc_create_customer_adjustment(
  p_customer_id uuid, p_adj_date date, p_type adj_type, p_amount_fils bigint, p_reason text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; v_id uuid;
begin
  v_business := fn_assert_admin();

  if not exists (select 1 from customers where id = p_customer_id and business_id = v_business) then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;
  if p_amount_fils is null or p_amount_fils <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'REASON_REQUIRED'; end if;

  insert into customer_adjustments (business_id, customer_id, adj_date, type, amount_fils, reason, created_by)
  values (v_business, p_customer_id, p_adj_date, p_type, p_amount_fils, p_reason, auth.uid())
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

-- ============================================================
-- EXPENSE RPCs
-- ============================================================
create or replace function rpc_create_expense(
  p_expense_date date,
  p_category expense_category,
  p_amount_fils bigint,
  p_method pay_method default 'cash',
  p_cash_account_id uuid default null,
  p_payee text default null,
  p_description text default null,
  p_reference_no text default null,
  p_receipt_path text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_business uuid;
  v_id uuid;
  v_no text;
begin
  v_business := fn_assert_active_user();

  if p_amount_fils is null or p_amount_fils <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if p_expense_date is null then raise exception 'DATE_REQUIRED'; end if;
  perform fn_validate_cash_account(v_business, p_cash_account_id, p_method);

  v_no := fn_next_doc_no(v_business, 'expense', 'EX');

  insert into expenses (
    business_id, expense_no, expense_date, category, amount_fils, method,
    cash_account_id, payee, description, reference_no, receipt_path,
    source, created_by
  ) values (
    v_business, v_no, p_expense_date, p_category, p_amount_fils, p_method,
    p_cash_account_id, p_payee, p_description, p_reference_no, p_receipt_path,
    'manual', auth.uid()
  ) returning id into v_id;

  if p_cash_account_id is not null then
    insert into cash_transactions (
      business_id, account_id, txn_date, direction, amount_fils,
      source, source_id, notes, created_by
    ) values (
      v_business, p_cash_account_id, p_expense_date, 'out', p_amount_fils,
      'expense', v_id, 'Expense ' || v_no, auth.uid()
    );
  end if;

  return jsonb_build_object('id', v_id, 'expense_no', v_no);
end;
$$;

create or replace function rpc_void_expense(p_expense_id uuid, p_reason text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; r expenses;
begin
  v_business := fn_assert_admin();

  select * into r from expenses
  where id = p_expense_id and business_id = v_business for update;
  if not found then raise exception 'EXPENSE_NOT_FOUND'; end if;
  if r.status <> 'posted' then raise exception 'EXPENSE_NOT_POSTED'; end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'REASON_REQUIRED'; end if;

  update expenses
     set status = 'void', voided_at = now(), voided_by = auth.uid(), void_reason = p_reason
   where id = p_expense_id;

  update cash_transactions
     set status = 'reversed', reversed_at = now(), reverse_reason = p_reason
   where source = 'expense' and source_id = p_expense_id and status = 'posted';

  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- EMPLOYEE ADVANCE RPCs (admin)
-- ============================================================
create or replace function rpc_create_employee_advance(
  p_employee_id uuid, p_advance_date date, p_amount_fils bigint,
  p_method pay_method default 'cash', p_cash_account_id uuid default null, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; v_id uuid;
begin
  v_business := fn_assert_admin();

  if not exists (
    select 1 from employees
    where id = p_employee_id and business_id = v_business and status = 'active'
  ) then raise exception 'EMPLOYEE_NOT_FOUND'; end if;
  if p_amount_fils is null or p_amount_fils <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  perform fn_validate_cash_account(v_business, p_cash_account_id, p_method);

  insert into employee_advances (
    business_id, employee_id, advance_date, amount_fils, method, cash_account_id, notes, created_by
  ) values (
    v_business, p_employee_id, p_advance_date, p_amount_fils, p_method, p_cash_account_id, p_notes, auth.uid()
  ) returning id into v_id;

  if p_cash_account_id is not null then
    insert into cash_transactions (
      business_id, account_id, txn_date, direction, amount_fils,
      source, source_id, notes, created_by
    ) values (
      v_business, p_cash_account_id, p_advance_date, 'out', p_amount_fils,
      'advance', v_id, 'Employee advance', auth.uid()
    );
  end if;

  return jsonb_build_object('id', v_id);
end;
$$;

create or replace function rpc_reverse_employee_advance(p_advance_id uuid, p_reason text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; r employee_advances;
begin
  v_business := fn_assert_admin();

  select * into r from employee_advances
  where id = p_advance_id and business_id = v_business for update;
  if not found then raise exception 'ADVANCE_NOT_FOUND'; end if;
  if r.status = 'deducted' then raise exception 'ADVANCE_ALREADY_DEDUCTED'; end if;
  if r.status = 'reversed' then raise exception 'ADVANCE_ALREADY_REVERSED'; end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'REASON_REQUIRED'; end if;

  update employee_advances set status = 'reversed', updated_at = now() where id = p_advance_id;

  update cash_transactions
     set status = 'reversed', reversed_at = now(), reverse_reason = p_reason
   where source = 'advance' and source_id = p_advance_id and status = 'posted';

  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- PAYROLL RPCs (admin)
-- ============================================================
create or replace function rpc_generate_payroll(
  p_month smallint, p_year smallint,
  p_employee_ids uuid[] default null,
  p_lines jsonb default '[]'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_business uuid;
  v_emp record;
  v_line jsonb;
  v_ot bigint; v_bonus bigint; v_allow bigint; v_other bigint; v_adv bigint;
  v_net bigint;
  v_payroll uuid;
  v_created int := 0; v_skipped int := 0;
  v_ids uuid[] := '{}';
begin
  v_business := fn_assert_admin();

  if p_month between 1 and 12 is not true then raise exception 'INVALID_MONTH'; end if;
  if p_year between 2000 and 2100 is not true then raise exception 'INVALID_YEAR'; end if;

  for v_emp in
    select e.* from employees e
    where e.business_id = v_business and e.status = 'active'
      and (p_employee_ids is null or e.id = any (p_employee_ids))
    order by e.code
  loop
    if exists (
      select 1 from payroll_records
      where business_id = v_business and employee_id = v_emp.id
        and month = p_month and year = p_year
    ) then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    v_line := null;
    select je.value into v_line
    from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) je
    where (je.value ->> 'employee_id')::uuid = v_emp.id
    limit 1;

    v_ot := coalesce((v_line ->> 'overtime_fils')::bigint, 0);
    v_bonus := coalesce((v_line ->> 'bonus_fils')::bigint, 0);
    v_allow := coalesce((v_line ->> 'allowances_fils')::bigint, 0);
    v_other := coalesce((v_line ->> 'other_deductions_fils')::bigint, 0);
    if v_ot < 0 or v_bonus < 0 or v_allow < 0 or v_other < 0 then raise exception 'INVALID_AMOUNT'; end if;

    select coalesce(sum(amount_fils), 0) into v_adv
    from employee_advances
    where employee_id = v_emp.id and status = 'open';

    v_net := v_emp.basic_salary_fils + v_ot + v_bonus + v_allow - v_adv - v_other;
    if v_net < 0 then raise exception 'PAYROLL_NEGATIVE_NET: %', v_emp.full_name; end if;

    insert into payroll_records (
      business_id, employee_id, month, year,
      basic_fils, overtime_fils, bonus_fils, allowances_fils,
      adjustments_net_fils, advance_deduction_fils, other_deductions_fils,
      net_salary_fils, amount_paid_fils, status, created_by
    ) values (
      v_business, v_emp.id, p_month, p_year,
      v_emp.basic_salary_fils, v_ot, v_bonus, v_allow,
      0, v_adv, v_other,
      v_net, 0, 'draft', auth.uid()
    ) returning id into v_payroll;

    if v_adv > 0 then
      update employee_advances
         set status = 'deducted', deducted_payroll_id = v_payroll, updated_at = now()
       where employee_id = v_emp.id and status = 'open';
    end if;

    v_created := v_created + 1;
    v_ids := array_append(v_ids, v_payroll);
  end loop;

  return jsonb_build_object('created', v_created, 'skipped', v_skipped, 'payroll_ids', to_jsonb(v_ids));
end;
$$;

create or replace function rpc_update_draft_payroll(
  p_payroll_id uuid,
  p_overtime_fils bigint default null,
  p_bonus_fils bigint default null,
  p_allowances_fils bigint default null,
  p_other_deductions_fils bigint default null,
  p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_business uuid;
  r payroll_records;
  v_ot bigint; v_bonus bigint; v_allow bigint; v_other bigint;
  v_adv bigint; v_net bigint;
begin
  v_business := fn_assert_admin();

  select * into r from payroll_records
  where id = p_payroll_id and business_id = v_business for update;
  if not found then raise exception 'PAYROLL_NOT_FOUND'; end if;
  if r.status <> 'draft' then raise exception 'PAYROLL_NOT_DRAFT'; end if;

  v_ot := coalesce(p_overtime_fils, r.overtime_fils);
  v_bonus := coalesce(p_bonus_fils, r.bonus_fils);
  v_allow := coalesce(p_allowances_fils, r.allowances_fils);
  v_other := coalesce(p_other_deductions_fils, r.other_deductions_fils);
  if v_ot < 0 or v_bonus < 0 or v_allow < 0 or v_other < 0 then raise exception 'INVALID_AMOUNT'; end if;

  select coalesce(sum(amount_fils), 0) into v_adv
  from employee_advances where deducted_payroll_id = p_payroll_id and status = 'deducted';

  v_net := r.basic_fils + v_ot + v_bonus + v_allow + r.adjustments_net_fils - v_adv - v_other;
  if v_net < 0 then raise exception 'PAYROLL_NEGATIVE_NET'; end if;

  update payroll_records
     set overtime_fils = v_ot, bonus_fils = v_bonus, allowances_fils = v_allow,
         advance_deduction_fils = v_adv, other_deductions_fils = v_other,
         net_salary_fils = v_net, notes = coalesce(p_notes, r.notes)
   where id = p_payroll_id;

  return jsonb_build_object('ok', true, 'net_salary_fils', v_net);
end;
$$;

create or replace function rpc_link_advance(p_payroll_id uuid, p_advance_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; r payroll_records;
begin
  v_business := fn_assert_admin();

  select * into r from payroll_records
  where id = p_payroll_id and business_id = v_business for update;
  if not found then raise exception 'PAYROLL_NOT_FOUND'; end if;
  if r.status <> 'draft' then raise exception 'PAYROLL_NOT_DRAFT'; end if;

  if not exists (
    select 1 from employee_advances
    where id = p_advance_id and business_id = v_business
      and employee_id = r.employee_id and status = 'open'
  ) then raise exception 'ADVANCE_NOT_LINKABLE'; end if;

  update employee_advances
     set status = 'deducted', deducted_payroll_id = p_payroll_id, updated_at = now()
   where id = p_advance_id;

  perform fn_recompute_advance_deduction(p_payroll_id);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function rpc_unlink_advance(p_payroll_id uuid, p_advance_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; r payroll_records;
begin
  v_business := fn_assert_admin();

  select * into r from payroll_records
  where id = p_payroll_id and business_id = v_business for update;
  if not found then raise exception 'PAYROLL_NOT_FOUND'; end if;
  if r.status <> 'draft' then raise exception 'PAYROLL_NOT_DRAFT'; end if;

  if not exists (
    select 1 from employee_advances
    where id = p_advance_id and deducted_payroll_id = p_payroll_id and status = 'deducted'
  ) then raise exception 'ADVANCE_NOT_LINKED'; end if;

  update employee_advances
     set status = 'open', deducted_payroll_id = null, updated_at = now()
   where id = p_advance_id;

  perform fn_recompute_advance_deduction(p_payroll_id);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function rpc_approve_payroll(p_payroll_ids uuid[])
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; v_count int;
begin
  v_business := fn_assert_admin();

  update payroll_records
     set status = 'approved', approved_at = now(), approved_by = auth.uid()
   where id = any (p_payroll_ids) and business_id = v_business and status = 'draft';
  get diagnostics v_count = row_count;

  return jsonb_build_object('approved', v_count);
end;
$$;

create or replace function rpc_record_salary_payment(
  p_payroll_id uuid,
  p_amount_fils bigint,
  p_payment_date date,
  p_method pay_method default 'cash',
  p_cash_account_id uuid default null,
  p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_business uuid;
  r payroll_records;
  v_emp employees;
  v_sp uuid;
  v_expense uuid;
  v_no text;
begin
  v_business := fn_assert_admin();

  select * into r from payroll_records
  where id = p_payroll_id and business_id = v_business for update;
  if not found then raise exception 'PAYROLL_NOT_FOUND'; end if;
  if r.status not in ('approved', 'partial', 'paid') then raise exception 'PAYROLL_NOT_APPROVED'; end if;
  if p_amount_fils is null or p_amount_fils <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if r.net_salary_fils - r.amount_paid_fils < p_amount_fils then
    raise exception 'SALARY_EXCEEDS_OUTSTANDING';
  end if;
  perform fn_validate_cash_account(v_business, p_cash_account_id, p_method);

  select * into v_emp from employees where id = r.employee_id;
  v_no := fn_next_doc_no(v_business, 'payment', 'SAL');

  insert into salary_payments (
    business_id, payroll_id, employee_id, payment_date, amount_fils,
    method, cash_account_id, notes, status, created_by
  ) values (
    v_business, p_payroll_id, r.employee_id, p_payment_date, p_amount_fils,
    p_method, p_cash_account_id, p_notes, 'posted', auth.uid()
  ) returning id into v_sp;

  if p_cash_account_id is not null then
    insert into cash_transactions (
      business_id, account_id, txn_date, direction, amount_fils,
      source, source_id, notes, created_by
    ) values (
      v_business, p_cash_account_id, p_payment_date, 'out', p_amount_fils,
      'salary_payment', v_sp, 'Salary ' || v_no, auth.uid()
    );
  end if;

  -- Audit-trail expense row (source='payroll'); the P&L engine counts
  -- payroll cost from payroll_records only, so this is never double-counted.
  insert into expenses (
    business_id, expense_no, expense_date, category, amount_fils, method,
    cash_account_id, payee, description, source, payroll_id, salary_payment_id, created_by
  ) values (
    v_business, fn_next_doc_no(v_business, 'expense', 'EX'), p_payment_date,
    'staff_salary', p_amount_fils, p_method, p_cash_account_id, v_emp.full_name,
    'Salary payment — ' || v_emp.full_name || ' (' || r.month || '/' || r.year || ')',
    'payroll', p_payroll_id, v_sp, auth.uid()
  ) returning id into v_expense;

  return jsonb_build_object('salary_payment_id', v_sp, 'expense_id', v_expense);
end;
$$;

create or replace function rpc_reverse_salary_payment(p_salary_payment_id uuid, p_reason text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid; r salary_payments;
begin
  v_business := fn_assert_admin();

  select * into r from salary_payments
  where id = p_salary_payment_id and business_id = v_business for update;
  if not found then raise exception 'SALARY_PAYMENT_NOT_FOUND'; end if;
  if r.status <> 'posted' then raise exception 'SALARY_PAYMENT_NOT_POSTED'; end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'REASON_REQUIRED'; end if;

  update salary_payments
     set status = 'reversed', reversed_at = now(), reversed_by = auth.uid(), reverse_reason = p_reason
   where id = p_salary_payment_id;

  update cash_transactions
     set status = 'reversed', reversed_at = now(), reverse_reason = p_reason
   where source = 'salary_payment' and source_id = p_salary_payment_id and status = 'posted';

  update expenses
     set status = 'void', voided_at = now(), voided_by = auth.uid(),
         void_reason = 'Salary payment reversed: ' || p_reason
   where salary_payment_id = p_salary_payment_id and status = 'posted';

  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- CASH & BANK RPCs (admin)
-- ============================================================
create or replace function rpc_cash_transfer(
  p_from_account_id uuid, p_to_account_id uuid, p_txn_date date,
  p_amount_fils bigint, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_business uuid;
  v_group uuid := gen_random_uuid();
begin
  v_business := fn_assert_admin();

  if p_amount_fils is null or p_amount_fils <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if p_from_account_id = p_to_account_id then raise exception 'SAME_ACCOUNT'; end if;

  if not exists (select 1 from cash_accounts where id = p_from_account_id and business_id = v_business and active)
     or not exists (select 1 from cash_accounts where id = p_to_account_id and business_id = v_business and active) then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;

  insert into cash_transactions (
    business_id, account_id, txn_date, direction, amount_fils,
    source, source_id, transfer_group, counterparty_account_id, notes, created_by
  ) values
    (v_business, p_from_account_id, p_txn_date, 'out', p_amount_fils,
     'transfer_out', v_group, v_group, p_to_account_id, p_notes, auth.uid()),
    (v_business, p_to_account_id, p_txn_date, 'in', p_amount_fils,
     'transfer_in', v_group, v_group, p_from_account_id, p_notes, auth.uid());

  return jsonb_build_object('transfer_group', v_group);
end;
$$;

create or replace function rpc_cash_deposit(
  p_account_id uuid, p_txn_date date, p_amount_fils bigint, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid;
begin
  v_business := fn_assert_admin();
  if p_amount_fils is null or p_amount_fils <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if not exists (select 1 from cash_accounts where id = p_account_id and business_id = v_business and active) then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;
  insert into cash_transactions (
    business_id, account_id, txn_date, direction, amount_fils, source, notes, created_by
  ) values (
    v_business, p_account_id, p_txn_date, 'in', p_amount_fils, 'deposit', p_notes, auth.uid()
  );
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function rpc_cash_withdrawal(
  p_account_id uuid, p_txn_date date, p_amount_fils bigint, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid;
begin
  v_business := fn_assert_admin();
  if p_amount_fils is null or p_amount_fils <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if not exists (select 1 from cash_accounts where id = p_account_id and business_id = v_business and active) then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;
  insert into cash_transactions (
    business_id, account_id, txn_date, direction, amount_fils, source, notes, created_by
  ) values (
    v_business, p_account_id, p_txn_date, 'out', p_amount_fils, 'withdrawal', p_notes, auth.uid()
  );
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function rpc_cash_adjustment(
  p_account_id uuid, p_txn_date date, p_amount_fils bigint, p_reason text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_business uuid;
begin
  v_business := fn_assert_admin();
  if p_amount_fils is null or p_amount_fils = 0 then raise exception 'INVALID_AMOUNT'; end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'REASON_REQUIRED'; end if;
  if not exists (select 1 from cash_accounts where id = p_account_id and business_id = v_business and active) then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;
  insert into cash_transactions (
    business_id, account_id, txn_date, direction, amount_fils, source, notes, created_by
  ) values (
    v_business, p_account_id, p_txn_date,
    case when p_amount_fils > 0 then 'in'::txn_direction else 'out'::txn_direction end,
    abs(p_amount_fils), 'adjustment', p_reason, auth.uid()
  );
  return jsonb_build_object('ok', true);
end;
$$;

commit;
