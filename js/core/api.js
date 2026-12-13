// Centralized data access layer — the ONLY module that talks to Supabase.
// Financial writes always go through Postgres RPC functions, never raw inserts.
import { sb } from './supabase-client.js';

function wrap(error) {
  const e = new Error(error.message || String(error));
  e.code = error.code || '';
  e.raw = error;
  return e;
}

/** Extracts our Postgres exception code (e.g. 'ALLOCATION_EXCEEDS_DUE') when present. */
export function errCode(err) {
  const msg = String(err?.message || '');
  const m = msg.match(/^(NO_PROFILE|INACTIVE_USER|NO_BUSINESS|FORBIDDEN_ADMIN_ONLY|CUSTOMER_NOT_FOUND|NO_ITEMS|INVALID_ITEM|INVALID_TOTAL|INVALID_AMOUNT|INVALID_ALLOCATION|INVALID_MONTH|INVALID_YEAR|INVOICE_NOT_FOUND|INVOICE_NOT_POSTED|INVOICE_HAS_ALLOCATIONS|PAYMENT_NOT_FOUND|PAYMENT_NOT_POSTED|ALLOCATION_NOT_FOUND|ALLOCATION_EXCEEDS_PAYMENT|ALLOCATION_EXCEEDS_DUE|ACCOUNT_REQUIRED|ACCOUNT_NOT_FOUND|ACCOUNT_TYPE_MISMATCH|EXPENSE_NOT_FOUND|EXPENSE_NOT_POSTED|EMPLOYEE_NOT_FOUND|ADVANCE_NOT_FOUND|ADVANCE_ALREADY_DEDUCTED|ADVANCE_ALREADY_REVERSED|ADVANCE_NOT_LINKABLE|ADVANCE_NOT_LINKED|PAYROLL_NOT_FOUND|PAYROLL_NOT_DRAFT|PAYROLL_NOT_APPROVED|PAYROLL_NEGATIVE_NET[^:]*|SALARY_EXCEEDS_OUTSTANDING|SALARY_PAYMENT_NOT_FOUND|SALARY_PAYMENT_NOT_POSTED|SAME_ACCOUNT|REASON_REQUIRED|DATE_REQUIRED|CONFIG_MISSING)/);
  return m ? m[1] : null;
}

/**
 * list('customers', { select, filters: [['status','eq','active']], order: ['name', false], limit: 50 })
 * Filter ops: eq, neq, gt, gte, lt, lte, ilike, in, is, contains.
 */
export async function list(table, { select = '*', filters = [], order = null, limit = null } = {}) {
  let q = sb().from(table).select(select);
  for (const [col, op, val] of filters) q = q[op](col, val);
  if (order) q = q.order(order[0], { ascending: order[1] !== false });
  if (limit) q = q.limit(limit);
  const { data, error } = await q;
  if (error) throw wrap(error);
  return data || [];
}

/** First matching row or null. */
export async function getOne(table, filters, select = '*') {
  let q = sb().from(table).select(select);
  for (const [col, op, val] of filters) q = q[op](col, val);
  const { data, error } = await q.limit(1).maybeSingle();
  if (error) throw wrap(error);
  return data;
}

/** Direct insert — master data only (customers, employees, accounts, settings). */
export async function insert(table, row) {
  const { data, error } = await sb().from(table).insert(row).select().single();
  if (error) throw wrap(error);
  return data;
}

/** Direct update — master data only. */
export async function update(table, row, filters) {
  let q = sb().from(table).update(row);
  for (const [col, op, val] of filters) q = q[op](col, val);
  const { data, error } = await q.select().single();
  if (error) throw wrap(error);
  return data;
}

/** Call a Postgres RPC (transaction-safe financial operations). */
export async function rpc(name, params = {}) {
  const { data, error } = await sb().rpc(name, params);
  if (error) throw wrap(error);
  return data;
}
