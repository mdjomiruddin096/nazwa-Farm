// Dashboard — every figure comes from live database records (no hardcoded totals).
import { list, getOne } from '../core/api.js';
import { t } from '../core/i18n.js';
import { formatAED, formatDateTime, escapeHtml, monthLabel, amountCompact } from '../core/format.js';
import { resolveRange, RANGE_PRESETS, monthKey, monthParts, lastNMonthKeys, addMonthsISO, startOfMonthISO } from '../core/dates.js';
import { icon, renderTable, moneyCell, badge, toast } from '../core/ui.js';

const state = { preset: 'thisMonth', customFrom: '', customTo: '' };
let charts = {};

const C = { green: '#198754', dark: '#14532D', light: '#A7E3C8', red: '#EF4444', redSoft: '#FCA5A5', amber: '#F59E0B', blue: '#3B82F6', gray: '#9CA3AF' };
const DOUGHNUT = [C.green, '#2E9E6B', C.amber, C.blue, '#8B5CF6', '#EC4899', C.gray, '#14B8A6', '#F97316', '#6366F1', '#84CC16', C.red];

const label = (prefix, val) => {
  const k = `${prefix}.${val}`;
  const v = t(k);
  return v === k ? val : v;
};

export async function render(mount) {
  Object.values(charts).forEach(c => c.destroy());
  charts = {};

  const range = resolveRange(state.preset, { from: state.customFrom, to: state.customTo });
  const pm = monthParts(monthKey(range.from));

  mount.innerHTML = `
    <div class="no-print flex flex-wrap items-center gap-2 mb-4" id="range-bar">
      ${RANGE_PRESETS.map(p => `
        <button data-preset="${p}" class="nf-chip px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors
          ${state.preset === p ? 'bg-primary text-white border-primary' : 'bg-white text-gray-600 border-gray-300 hover:border-primary hover:text-primary'}">
          ${t(`range.${p}`)}
        </button>`).join('')}
      <span class="text-xs text-gray-400 ml-1">${escapeHtml(range.from)} → ${escapeHtml(range.to)}</span>
      <div class="flex-1"></div>
      <button id="dash-refresh" class="p-2 rounded-lg bg-white border border-gray-300 text-gray-500 hover:text-primary hover:border-primary" title="${t('common.refresh')}">${icon('refresh')}</button>
    </div>
    <div id="custom-range" class="no-print ${state.preset === 'custom' ? '' : 'hidden'} mb-4 flex flex-wrap items-end gap-3 nf-card p-4">
      <div>
        <label class="nf-label" for="cr-from">${t('common.from')}</label>
        <input id="cr-from" type="date" class="nf-input" value="${escapeHtml(state.customFrom || range.from)}" />
      </div>
      <div>
        <label class="nf-label" for="cr-to">${t('common.to')}</label>
        <input id="cr-to" type="date" class="nf-input" value="${escapeHtml(state.customTo || range.to)}" />
      </div>
      <button id="cr-apply" class="nf-btn-primary">${t('common.apply')}</button>
    </div>

    <!-- Summary cards -->
    <div class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 mb-6" id="cards">
      ${['sales', 'payments_received', 'expenses', 'net_profit', 'customer_due', 'active_customers', 'employees', 'salary_expense', 'salary_paid', 'salary_outstanding', 'cash_balance', 'bank_balance']
        .map(k => `
        <div class="nf-card p-4 flex items-start gap-3">
          <div class="w-9 h-9 rounded-lg bg-primary-light text-primary-dark grid place-items-center shrink-0" id="ic-${k}"></div>
          <div class="min-w-0 w-full">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500 truncate" data-i18n="dash.cards.${k}">${t(`dash.cards.${k}`)}</p>
            <p class="text-base sm:text-lg font-semibold num mt-0.5 truncate" id="card-${k}">—</p>
            <p class="text-[11px] text-gray-400 mt-0.5 truncate" id="sub-${k}"></p>
          </div>
        </div>`).join('')}
    </div>

    <!-- Charts -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
      <div class="nf-card p-4 lg:col-span-2">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.charts.rev_vs_exp">${t('dash.charts.rev_vs_exp')}</h3>
        <div class="h-64"><canvas id="ch-rev-exp"></canvas></div>
      </div>
      <div class="nf-card p-4">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.charts.profit_trend">${t('dash.charts.profit_trend')}</h3>
        <div class="h-64"><canvas id="ch-profit"></canvas></div>
      </div>
      <div class="nf-card p-4">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.charts.customer_sales">${t('dash.charts.customer_sales')}</h3>
        <div class="h-64"><canvas id="ch-cust"></canvas></div>
      </div>
      <div class="nf-card p-4">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.charts.expense_breakdown">${t('dash.charts.expense_breakdown')}</h3>
        <div class="h-64"><canvas id="ch-exp"></canvas></div>
      </div>
      <div class="nf-card p-4">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.charts.collection_trend">${t('dash.charts.collection_trend')}</h3>
        <div class="h-64"><canvas id="ch-coll"></canvas></div>
      </div>
      <div class="nf-card p-4 lg:col-span-2">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.charts.salary_overview">${t('dash.charts.salary_overview')}</h3>
        <p class="text-[11px] text-gray-400 mb-2">${monthLabel(`${pm.year}-${String(pm.month).padStart(2, '0')}`)}</p>
        <div class="h-64"><canvas id="ch-sal"></canvas></div>
      </div>
    </div>

    <!-- Recent activity -->
    <div class="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-6">
      <div class="nf-card p-4">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.sections.recent_sales">${t('dash.sections.recent_sales')}</h3>
        <div id="sec-sales">${loadingBox()}</div>
      </div>
      <div class="nf-card p-4">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.sections.recent_payments">${t('dash.sections.recent_payments')}</h3>
        <div id="sec-payments">${loadingBox()}</div>
      </div>
      <div class="nf-card p-4">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.sections.recent_expenses">${t('dash.sections.recent_expenses')}</h3>
        <div id="sec-expenses">${loadingBox()}</div>
      </div>
    </div>

    <!-- Watchlists + monthly summary -->
    <div class="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-6">
      <div class="nf-card p-4">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.sections.due_customers">${t('dash.sections.due_customers')}</h3>
        <div id="sec-due">${loadingBox()}</div>
      </div>
      <div class="nf-card p-4">
        <h3 class="font-semibold text-sm mb-3" data-i18n="dash.sections.salary_due_employees">${t('dash.sections.salary_due_employees')}</h3>
        <div id="sec-saldue">${loadingBox()}</div>
      </div>
    </div>
    <div class="nf-card p-4">
      <h3 class="font-semibold text-sm mb-3" data-i18n="dash.sections.monthly_summary">${t('dash.sections.monthly_summary')}</h3>
      <div id="sec-summary">${loadingBox()}</div>
    </div>`;

  // card icons
  const cardIcons = {
    sales: 'invoice', payments_received: 'wallet', expenses: 'receipt', net_profit: 'chart',
    customer_due: 'dues', active_customers: 'users', employees: 'user', salary_expense: 'briefcase',
    salary_paid: 'cash', salary_outstanding: 'dues', cash_balance: 'cash', bank_balance: 'bank'
  };
  for (const [k, ic] of Object.entries(cardIcons)) {
    const el = mount.querySelector(`#ic-${k}`);
    if (el) el.innerHTML = icon(ic);
  }

  // range events
  mount.querySelectorAll('#range-bar [data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.preset = btn.dataset.preset;
      render(mount).catch(console.error);
    });
  });
  mount.querySelector('#dash-refresh')?.addEventListener('click', () => render(mount).catch(console.error));
  mount.querySelector('#cr-apply')?.addEventListener('click', () => {
    state.customFrom = mount.querySelector('#cr-from').value;
    state.customTo = mount.querySelector('#cr-to').value;
    render(mount).catch(console.error);
  });

  await load(mount, range, pm).catch(err => {
    console.error(err);
    toast(t('common.error_generic'), 'error');
  });
}

function loadingBox() {
  return `<div class="space-y-2">${'<div class="nf-skeleton h-8"></div>'.repeat(3)}</div>`;
}

function setCard(mount, key, value, sub) {
  const el = mount.querySelector(`#card-${key}`);
  if (el) el.innerHTML = value;
  const subEl = mount.querySelector(`#sub-${key}`);
  if (subEl) subEl.textContent = sub || '';
}

function mkChart(id, config) {
  const canvas = document.getElementById(id);
  if (!canvas) return;
  if (charts[id]) charts[id].destroy();
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.color = '#6B7280';
  charts[id] = new Chart(canvas, config);
}

function axisOpts() {
  return {
    x: { grid: { color: '#F3F4F6' }, ticks: { font: { size: 10 } } },
    y: { beginAtZero: true, grid: { color: '#F3F4F6' }, ticks: { font: { size: 10 }, callback: v => amountCompact(v) } }
  };
}

const LEGEND = { display: true, position: 'bottom', labels: { boxWidth: 10, boxHeight: 10, font: { size: 11 } } };

async function load(mount, range, pm) {
  const { from, to } = range;
  const [sales, payments, expRows, payrollMonth, dueRows, activeCustomers, activeEmployees, balances, pnlRows, custSalesRows, salEmpRows, recentSales, recentPayments, recentExpenses, dueList, salDueList] = await Promise.all([
    list('sales_invoices', { select: 'total_fils', filters: [['status', 'eq', 'posted'], ['invoice_date', 'gte', from], ['invoice_date', 'lte', to]] }),
    list('customer_payments', { select: 'amount_fils, payment_date', filters: [['status', 'eq', 'posted'], ['payment_date', 'gte', from], ['payment_date', 'lte', to]] }),
    list('expenses', { select: 'category, amount_fils', filters: [['status', 'eq', 'posted'], ['source', 'eq', 'manual'], ['expense_date', 'gte', from], ['expense_date', 'lte', to]] }),
    getOne('vw_payroll_month', [['month', 'eq', pm.month], ['year', 'eq', pm.year]]),
    list('vw_customer_due', { select: 'current_due_fils', filters: [['active', 'eq', true]] }),
    list('customers', { select: 'id', filters: [['active', 'eq', true]] }),
    list('employees', { select: 'id', filters: [['status', 'eq', 'active']] }),
    list('vw_cash_account_balance', { select: 'type, balance_fils', filters: [['active', 'eq', true]] }),
    list('vw_monthly_pnl', { select: 'month_start, sales_fils, manual_expense_fils, payroll_expense_fils, profit_fils' }),
    list('sales_invoices', { select: 'total_fils, customers(name)', filters: [['status', 'eq', 'posted'], ['invoice_date', 'gte', from], ['invoice_date', 'lte', to]] }),
    list('vw_payroll_employee', { select: 'code, full_name, net_salary_fils, amount_paid_fils', filters: [['month', 'eq', pm.month], ['year', 'eq', pm.year]], order: ['net_salary_fils', false] }),
    list('sales_invoices', { select: 'invoice_no, invoice_date, total_fils, status, customers(name)', filters: [['status', 'eq', 'posted']], order: ['invoice_date', false], limit: 5 }),
    list('customer_payments', { select: 'payment_no, payment_date, amount_fils, status, customers(name)', filters: [['status', 'eq', 'posted']], order: ['payment_date', false], limit: 5 }),
    list('expenses', { select: 'expense_no, expense_date, amount_fils, status, category', filters: [['status', 'eq', 'posted']], order: ['expense_date', false], limit: 5 }),
    list('vw_customer_due', { select: 'code, name, current_due_fils, last_purchase_date, last_payment_date', filters: [['active', 'eq', true]], order: ['current_due_fils', false] }),
    list('vw_employee_salary_due', { select: 'code, full_name, total_net_fils, total_paid_fils, outstanding_fils, open_advances_fils', filters: [['employee_status', 'eq', 'active']], order: ['outstanding_fils', false] })
  ]);

  const sum = rows => rows.reduce((a, r) => a + (r.amount_fils || r.total_fils || 0), 0);
  const totalSales = sum(sales);
  const totalPayments = sum(payments);
  const manualExp = sum(expRows);
  const payrollNet = payrollMonth?.net_salary_fils || 0;
  const totalExp = manualExp + payrollNet;
  const profit = totalSales - totalExp;
  const dueTotal = dueRows.reduce((a, r) => a + Math.max(r.current_due_fils || 0, 0), 0);
  const cashBal = balances.filter(b => b.type === 'cash').reduce((a, b) => a + b.balance_fils, 0);
  const bankBal = balances.filter(b => b.type === 'bank').reduce((a, b) => a + b.balance_fils, 0);
  const salaryMonthLabel = monthLabel(`${pm.year}-${String(pm.month).padStart(2, '0')}`);
  const rangeLabel = t(range.label);

  setCard(mount, 'sales', formatAED(totalSales), rangeLabel);
  setCard(mount, 'payments_received', formatAED(totalPayments), rangeLabel);
  setCard(mount, 'expenses', formatAED(totalExp), rangeLabel);
  setCard(mount, 'net_profit', `<span class="${profit < 0 ? 'text-red-600' : ''}">${formatAED(profit)}</span>`, rangeLabel);
  setCard(mount, 'customer_due', `<span class="${dueTotal > 0 ? 'text-amber-600' : ''}">${formatAED(dueTotal)}</span>`, '');
  setCard(mount, 'active_customers', String(activeCustomers.length), '');
  setCard(mount, 'employees', String(activeEmployees.length), '');
  setCard(mount, 'salary_expense', formatAED(payrollNet), salaryMonthLabel);
  setCard(mount, 'salary_paid', formatAED(payrollMonth?.paid_fils || 0), salaryMonthLabel);
  setCard(mount, 'salary_outstanding', formatAED(payrollMonth?.outstanding_fils || 0), salaryMonthLabel);
  setCard(mount, 'cash_balance', formatAED(cashBal), '');
  setCard(mount, 'bank_balance', formatAED(bankBal), '');

  // ----- charts -----
  const last12 = lastNMonthKeys(12);
  const pnlByMonth = Object.fromEntries(pnlRows.map(r => [String(r.month_start).slice(0, 7), r]));
  const labels = last12.map(m => monthLabel(m));
  const revenue = last12.map(m => pnlByMonth[m]?.sales_fils || 0);
  const expenses = last12.map(m => (pnlByMonth[m]?.manual_expense_fils || 0) + (pnlByMonth[m]?.payroll_expense_fils || 0));
  const profits = last12.map(m => pnlByMonth[m]?.profit_fils || 0);

  mkChart('ch-rev-exp', {
    type: 'bar',
    data: { labels, datasets: [
      { label: t('dash.cols.sales'), data: revenue, backgroundColor: C.green, borderRadius: 4, maxBarThickness: 26 },
      { label: t('dash.cols.expenses'), data: expenses, backgroundColor: C.redSoft, borderRadius: 4, maxBarThickness: 26 }
    ] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: LEGEND }, scales: axisOpts() }
  });

  mkChart('ch-profit', {
    type: 'line',
    data: { labels, datasets: [
      { label: t('dash.cols.profit'), data: profits, borderColor: C.dark, backgroundColor: 'rgba(25,135,84,.12)', fill: true, tension: .35, pointRadius: 2.5 }
    ] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: LEGEND }, scales: axisOpts() }
  });

  const byCust = {};
  for (const r of custSalesRows) {
    const name = r.customers?.name || '—';
    byCust[name] = (byCust[name] || 0) + r.total_fils;
  }
  const topCust = Object.entries(byCust).sort((a, b) => b[1] - a[1]).slice(0, 8);
  mkChart('ch-cust', {
    type: 'bar',
    data: { labels: topCust.map(e => e[0]), datasets: [
      { label: t('dash.cols.sales'), data: topCust.map(e => e[1]), backgroundColor: C.green, borderRadius: 4, maxBarThickness: 18 }
    ] },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, grid: { color: '#F3F4F6' }, ticks: { font: { size: 10 }, callback: v => amountCompact(v) } }, y: { grid: { display: false }, ticks: { font: { size: 10 } } } }
    }
  });

  const expByCat = {};
  for (const r of expRows) expByCat[r.category] = (expByCat[r.category] || 0) + r.amount_fils;
  const pmStart = `${pm.year}-${String(pm.month).padStart(2, '0')}-01`;
  if (payrollNet > 0 && startOfMonthISO(from) <= pmStart && pmStart <= to) {
    expByCat.staff_salary = (expByCat.staff_salary || 0) + payrollNet;
  }
  const expEntries = Object.entries(expByCat).sort((a, b) => b[1] - a[1]);
  mkChart('ch-exp', {
    type: 'doughnut',
    data: { labels: expEntries.map(e => label('exp', e[0])), datasets: [
      { data: expEntries.map(e => e[1]), backgroundColor: expEntries.map((_, i) => DOUGHNUT[i % DOUGHNUT.length]), borderWidth: 0 }
    ] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '58%', plugins: { legend: LEGEND } }
  });

  const monthsIn = monthKeysBetween(from, to);
  const payByMonth = {};
  for (const r of payments) {
    const k = monthKey(r.payment_date);
    payByMonth[k] = (payByMonth[k] || 0) + r.amount_fils;
  }
  mkChart('ch-coll', {
    type: 'bar',
    data: { labels: monthsIn.map(m => monthLabel(m)), datasets: [
      { label: t('dash.cards.payments_received'), data: monthsIn.map(m => payByMonth[m] || 0), backgroundColor: C.light, borderRadius: 4, maxBarThickness: 26 }
    ] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: LEGEND }, scales: axisOpts() }
  });

  mkChart('ch-sal', {
    type: 'bar',
    data: { labels: salEmpRows.slice(0, 10).map(r => r.full_name), datasets: [
      { label: t('dash.cards.salary_expense'), data: salEmpRows.slice(0, 10).map(r => r.net_salary_fils), backgroundColor: C.green, borderRadius: 4, maxBarThickness: 18 },
      { label: t('dash.cards.salary_paid'), data: salEmpRows.slice(0, 10).map(r => r.amount_paid_fils), backgroundColor: C.dark, borderRadius: 4, maxBarThickness: 18 }
    ] },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      plugins: { legend: LEGEND },
      scales: { x: { beginAtZero: true, grid: { color: '#F3F4F6' }, ticks: { font: { size: 10 }, callback: v => amountCompact(v) } }, y: { grid: { display: false }, ticks: { font: { size: 10 } } } }
    }
  });

  // ----- sections -----
  const sec = (id, html) => { const el = mount.querySelector(id); if (el) el.innerHTML = html; };

  sec('#sec-sales', renderTable({
    columns: [
      { key: 'invoice_no', label: '#' }, { key: 'name', label: t('common.customer'), format: v => escapeHtml(v?.name || v) },
      { key: 'invoice_date', label: t('common.date'), format: v => escapeHtml(v) },
      { key: 'total_fils', label: t('common.total'), num: true, format: v => moneyCell(v) },
      { key: 'status', label: t('common.status'), format: v => badge(v) }
    ],
    rows: recentSales.map(r => ({ ...r, name: r.customers?.name })),
    empty: t('common.no_data')
  }));

  sec('#sec-payments', renderTable({
    columns: [
      { key: 'payment_no', label: '#' }, { key: 'name', label: t('common.customer'), format: v => escapeHtml(v?.name || v) },
      { key: 'payment_date', label: t('common.date'), format: v => escapeHtml(v) },
      { key: 'amount_fils', label: t('common.amount'), num: true, format: v => moneyCell(v) },
      { key: 'status', label: t('common.status'), format: v => badge(v) }
    ],
    rows: recentPayments.map(r => ({ ...r, name: r.customers?.name })),
    empty: t('common.no_data')
  }));

  sec('#sec-expenses', renderTable({
    columns: [
      { key: 'expense_no', label: '#' },
      { key: 'category', label: t('common.category'), format: v => escapeHtml(label('exp', v)) },
      { key: 'expense_date', label: t('common.date'), format: v => escapeHtml(v) },
      { key: 'amount_fils', label: t('common.amount'), num: true, format: v => moneyCell(v) },
      { key: 'status', label: t('common.status'), format: v => badge(v) }
    ],
    rows: recentExpenses,
    empty: t('common.no_data')
  }));

  const withDue = dueList.filter(r => r.current_due_fils > 0).slice(0, 8);
  sec('#sec-due', renderTable({
    columns: [
      { key: 'name', label: t('common.customer'), format: v => escapeHtml(v) },
      { key: 'current_due_fils', label: t('dash.cols.due'), num: true, format: v => `<span class="num text-amber-600">${escapeHtml(formatAED(v))}</span>` },
      { key: 'last_purchase_date', label: t('dash.cols.last_purchase'), format: v => escapeHtml(v || '—') },
      { key: 'last_payment_date', label: t('dash.cols.last_payment'), format: v => escapeHtml(v || '—') }
    ],
    rows: withDue,
    empty: t('common.no_data')
  }));

  const salDue = salDueList.filter(r => r.outstanding_fils > 0).slice(0, 8);
  sec('#sec-saldue', renderTable({
    columns: [
      { key: 'full_name', label: t('common.employee'), format: v => escapeHtml(v) },
      { key: 'total_net_fils', label: t('dash.cards.salary_expense'), num: true, format: v => moneyCell(v) },
      { key: 'total_paid_fils', label: t('dash.cards.salary_paid'), num: true, format: v => moneyCell(v) },
      { key: 'outstanding_fils', label: t('dash.cards.salary_outstanding'), num: true, format: v => `<span class="num text-amber-600">${escapeHtml(formatAED(v))}</span>` },
      { key: 'open_advances_fils', label: t('nav.payroll'), num: true, format: v => v > 0 ? moneyCell(v) : '<span class="text-gray-300">—</span>' }
    ],
    rows: salDue,
    empty: t('common.no_data')
  }));

  const summaryRows = last12.slice().reverse().map(m => ({
    month: monthLabel(m),
    sales_fils: pnlByMonth[m]?.sales_fils || 0,
    expenses: (pnlByMonth[m]?.manual_expense_fils || 0) + (pnlByMonth[m]?.payroll_expense_fils || 0),
    profit_fils: pnlByMonth[m]?.profit_fils || 0
  }));
  sec('#sec-summary', renderTable({
    columns: [
      { key: 'month', label: t('dash.cols.month') },
      { key: 'sales_fils', label: t('dash.cols.sales'), num: true, format: v => moneyCell(v) },
      { key: 'expenses', label: t('dash.cols.expenses'), num: true, format: v => moneyCell(v) },
      { key: 'profit_fils', label: t('dash.cols.profit'), num: true, format: v => `<span class="num ${v < 0 ? 'text-red-600' : 'text-emerald-700'}">${escapeHtml(formatAED(v))}</span>` }
    ],
    rows: summaryRows,
    empty: t('common.no_data')
  }));
}

/** month keys between from..to inclusive, capped at 12 */
function monthKeysBetween(from, to) {
  const out = [];
  const endKey = monthKey(to);
  let iso = startOfMonthISO(from);
  while (out.length < 12) {
    const k = monthKey(iso);
    out.push(k);
    if (k >= endKey) break;
    iso = addMonthsISO(iso, 1);
  }
  return out;
}
