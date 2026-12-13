// Reusable UI toolkit: icons, nav, toasts, modals, tables, badges, form helpers.
import { NAV_ITEMS } from './nav.js';
import { t, applyI18n, otherLangLabel, setLang } from './i18n.js';
import { formatAED, escapeHtml } from './format.js';

// ---------- Icons (inline stroke SVG, lucide-style) ----------
const P = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  invoice: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  dues: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="8" y1="15" x2="12" y2="15"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  bank: '<line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><path d="M12 2 20 7H4l8-5Z"/>',
  chart: '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  pencil: '<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  message: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>'
};

export function icon(name, cls = '') {
  const paths = P[name] || P.info;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

// ---------- Navigation ----------
export function buildNav() {
  const nav = document.getElementById('main-nav');
  if (!nav) return;
  nav.innerHTML = NAV_ITEMS.map(item => `
    <a href="#/${item.route}" data-route="${item.route}" class="nav-item" title="${t(item.key)}">
      ${icon(item.icon)}
      <span data-i18n="${item.key}">${t(item.key)}</span>
    </a>`).join('');
  applyI18n(nav);
}

export function setActiveNav(route) {
  document.querySelectorAll('#main-nav [data-route]').forEach(a => {
    a.classList.toggle('active', a.dataset.route === route);
  });
}

// ---------- Toasts ----------
export function toast(message, type = 'success') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const colors = {
    success: 'bg-white border-emerald-200 text-ink',
    error: 'bg-white border-red-300 text-ink',
    warn: 'bg-white border-amber-300 text-ink',
    info: 'bg-white border-gray-200 text-ink'
  };
  const dot = { success: 'bg-emerald-500', error: 'bg-red-500', warn: 'bg-amber-500', info: 'bg-gray-400' };
  const el = document.createElement('div');
  el.className = `nf-toast flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg ${colors[type] || colors.info}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="mt-1.5 w-2 h-2 rounded-full shrink-0 ${dot[type] || dot.info}"></span><div class="text-sm leading-snug">${escapeHtml(message)}</div>`;
  root.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ---------- Modal ----------
export function openModal({ title, content, size = 'md', onClose }) {
  const root = document.getElementById('modal-root');
  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };
  const overlay = document.createElement('div');
  overlay.className = 'fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-ink/50 overflow-y-auto';
  overlay.innerHTML = `
    <div class="nf-modal-panel w-full ${widths[size] || widths.md} bg-white sm:rounded-2xl rounded-t-2xl shadow-2xl my-0 sm:my-8 max-h-[92vh] flex flex-col" role="dialog" aria-modal="true">
      <div class="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 shrink-0">
        <h3 class="font-semibold text-ink">${escapeHtml(title)}</h3>
        <button class="nf-close p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600">${icon('x')}</button>
      </div>
      <div class="nf-modal-body overflow-y-auto p-5"></div>
    </div>`;
  const panel = overlay.querySelector('.nf-modal-panel');
  const body = overlay.querySelector('.nf-modal-body');
  if (typeof content === 'string') body.innerHTML = content; else body.appendChild(content);
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    if (onClose) onClose();
  };
  const onKey = e => { if (e.key === 'Escape') close(); };
  overlay.querySelector('.nf-close').addEventListener('click', close);
  overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onKey);
  root.appendChild(overlay);
  return { el: overlay, body, close };
}

/** Promise<boolean> confirmation dialog. */
export function confirmDialog({ title, message, confirmLabel, cancelLabel, danger = false }) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <p class="text-sm text-gray-600 leading-relaxed">${message}</p>
      <div class="mt-5 flex justify-end gap-2">
        <button class="nf-cancel nf-btn-outline" data-i18n="common.cancel">${t('common.cancel')}</button>
        <button class="nf-ok ${danger ? 'nf-btn-danger' : 'nf-btn-primary'}">${escapeHtml(confirmLabel || t('common.confirm'))}</button>
      </div>`;
    const m = openModal({ title, content: wrap, size: 'sm', onClose: () => resolve(false) });
    wrap.querySelector('.nf-cancel').addEventListener('click', () => m.close());
    wrap.querySelector('.nf-ok').addEventListener('click', () => { resolve(true); m.close(); });
  });
}

// ---------- Tables ----------
/**
 * renderTable({ columns: [{key,label,format,num,cls}], rows, empty })
 * format(value,row) may return HTML (caller escapes). Without format, value is escaped.
 */
export function renderTable({ columns, rows, empty }) {
  if (!rows || rows.length === 0) {
    return `<div class="py-10 text-center text-sm text-gray-400">${escapeHtml(empty || t('common.no_data'))}</div>`;
  }
  const head = columns.map(c => `<th class="${c.num ? 'text-right' : ''} ${c.cls || ''}">${escapeHtml(c.label)}</th>`).join('');
  const body = rows.map((row, i) => `<tr>${columns.map(c => {
    const val = c.format ? c.format(row[c.key], row, i) : escapeHtml(row[c.key]);
    return `<td class="${c.num ? 'num text-right' : ''} ${c.cls || ''}">${val ?? ''}</td>`;
  }).join('')}</tr>`).join('');
  return `<div class="overflow-x-auto"><table class="nf-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

const BADGE = {
  paid: 'bg-emerald-100 text-emerald-700',
  partial: 'bg-amber-100 text-amber-700',
  unpaid: 'bg-red-100 text-red-700',
  posted: 'bg-gray-100 text-gray-600',
  reversed: 'bg-red-100 text-red-600',
  void: 'bg-gray-200 text-gray-500',
  draft: 'bg-gray-100 text-gray-600',
  approved: 'bg-sky-100 text-sky-700',
  open: 'bg-amber-100 text-amber-700',
  deducted: 'bg-emerald-100 text-emerald-700',
  active: 'bg-emerald-100 text-emerald-700',
  archived: 'bg-gray-200 text-gray-500',
  debit: 'bg-red-100 text-red-700',
  credit: 'bg-emerald-100 text-emerald-700'
};

export function badge(status) {
  if (status == null || status === '') return '';
  const cls = BADGE[status] || 'bg-gray-100 text-gray-600';
  return `<span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${cls}">${escapeHtml(t(`status.${status}`, undefined) === `status.${status}` ? status : t(`status.${status}`))}</span>`;
}

export function moneyCell(fils) {
  return `<span class="num ${fils < 0 ? 'text-red-600' : ''}">${escapeHtml(formatAED(fils))}</span>`;
}

// ---------- Page helpers ----------
export function pageHeader(title, actionsHtml = '') {
  return `<div class="flex flex-wrap items-center gap-3 justify-between mb-5">
    <h2 class="text-xl font-semibold">${escapeHtml(title)}</h2>
    <div class="flex items-center gap-2 no-print">${actionsHtml}</div>
  </div>`;
}

export function emptyState(message, iconName = 'info') {
  return `<div class="py-12 text-center text-gray-400">
    <div class="mx-auto w-12 h-12 rounded-full bg-gray-100 grid place-items-center text-gray-400 mb-3">${icon(iconName)}</div>
    <p class="text-sm">${escapeHtml(message)}</p>
  </div>`;
}

// ---------- Forms ----------
export function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function showFieldErrors(form, errors) {
  form.querySelectorAll('.nf-field-error').forEach(e => e.remove());
  form.querySelectorAll('[data-invalid]').forEach(e => {
    e.removeAttribute('data-invalid');
    e.classList.remove('border-red-400');
  });
  if (!errors) return;
  for (const [field, msg] of Object.entries(errors)) {
    const input = form.querySelector(`[name="${field}"]`);
    if (input) {
      input.setAttribute('data-invalid', '1');
      input.classList.add('border-red-400');
      const note = document.createElement('p');
      note.className = 'nf-field-error text-[11px] text-red-600 mt-1';
      note.textContent = msg;
      input.closest('div')?.appendChild(note);
    }
  }
}

// ---------- Boot ----------
export function initUI() {
  buildNav();

  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const openSidebar = () => { sidebar.classList.remove('-translate-x-full'); backdrop.classList.remove('hidden'); };
  const closeSidebar = () => { sidebar.classList.add('-translate-x-full'); backdrop.classList.add('hidden'); };
  document.getElementById('btn-menu')?.addEventListener('click', openSidebar);
  backdrop?.addEventListener('click', closeSidebar);
  document.getElementById('main-nav')?.addEventListener('click', e => {
    if (e.target.closest('a')) closeSidebar();
  });

  const langBtn = document.getElementById('btn-lang');
  langBtn?.addEventListener('click', () => setLang(otherLang()));

  // Online / offline status
  const banner = document.getElementById('offline-banner');
  const dot = document.getElementById('conn-dot');
  const text = document.getElementById('conn-text');
  const update = () => {
    const online = navigator.onLine;
    banner.classList.toggle('hidden', online);
    if (dot && text) {
      dot.className = `w-2 h-2 rounded-full ${online ? 'bg-emerald-500' : 'bg-red-500'}`;
      text.textContent = t(online ? 'common.online' : 'common.offline');
    }
    document.dispatchEvent(new CustomEvent(online ? 'nf:online' : 'nf:offline'));
  };
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();

  // Global error safety net
  window.addEventListener('unhandledrejection', e => {
    console.error(e.reason);
    toast(t('common.error_generic'), 'error');
  });
}
