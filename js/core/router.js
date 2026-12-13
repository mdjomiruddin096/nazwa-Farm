// Hash router: #/module, #/module/param
import { t, applyI18n } from './i18n.js';
import { isLogged } from './auth.js';
import { setActiveNav, icon } from './ui.js';

const ROUTES = {
  dashboard: { title: 'nav.dashboard', load: () => import('../modules/dashboard.js') },
  customers: { title: 'nav.customers', load: () => import('../modules/customers.js') },
  invoices: { title: 'nav.invoices', load: () => import('../modules/invoices.js') },
  payments: { title: 'nav.payments', load: () => import('../modules/payments.js') },
  dues: { title: 'nav.dues', load: () => import('../modules/dues.js') },
  expenses: { title: 'nav.expenses', load: () => import('../modules/expenses.js') },
  employees: { title: 'nav.employees', load: () => import('../modules/employees.js') },
  payroll: { title: 'nav.payroll', load: () => import('../modules/payroll.js') },
  cashbank: { title: 'nav.cashbank', load: () => import('../modules/cashbank.js') },
  reports: { title: 'nav.reports', load: () => import('../modules/reports.js') },
  settings: { title: 'nav.settings', load: () => import('../modules/settings.js') },
  backup: { title: 'nav.backup', load: () => import('../modules/backup.js') }
};

export function initRouter() {
  window.addEventListener('hashchange', renderRoute);
  document.addEventListener('nf:lang', () => { applyI18n(document); renderRoute(); });
  document.addEventListener('nf:auth', renderRoute);
  renderRoute();
}

export async function renderRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [name = 'dashboard', ...rest] = raw.split('/');

  // Unauthenticated: the login screen owns the viewport; nothing else renders.
  if (!isLogged()) {
    const title = document.getElementById('page-title');
    if (title) title.textContent = '';
    return;
  }
  if (name === 'login') {
    location.replace('#/dashboard');
    return;
  }

  const route = ROUTES[name] || ROUTES.dashboard;
  setActiveNav(ROUTES[name] ? name : 'dashboard');
  const title = document.getElementById('page-title');
  if (title) title.textContent = t(route.title);

  const mount = document.getElementById('app');
  try {
    const mod = await route.load();
    mount.innerHTML = '';
    await mod.render(mount, rest.join('/'));
    applyI18n(mount);
  } catch (err) {
    console.error('Route render failed:', err);
    mount.innerHTML = `<div class="nf-card p-10 text-center">
      <div class="mx-auto w-12 h-12 rounded-full bg-red-50 text-red-500 grid place-items-center mb-3">${icon('alert')}</div>
      <p class="font-semibold text-ink">${t('common.error_generic')}</p>
      <p class="text-sm text-gray-500 mt-1">${err && err.message ? String(err.message).slice(0, 200) : ''}</p>
    </div>`;
  }
}
