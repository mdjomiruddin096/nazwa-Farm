// Formatting helpers — money is always integer fils (1 AED = 100 fils).
// Dates are always computed in Asia/Dubai.
export const TIMEZONE = 'Asia/Dubai';
export const CURRENCY = 'AED';

const _num = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const _num0 = new Intl.NumberFormat('en-US');

/** fils (int) -> "1,234.50" */
export function amountStr(fils) {
  const v = Number(fils) || 0;
  return _num.format(v / 100);
}

/** fils (int) -> "AED 1,234.50" (negative shown as -AED 1,234.50) */
export function formatAED(fils, { symbol = true } = {}) {
  const v = Number(fils) || 0;
  const sign = v < 0 ? '-' : '';
  return `${sign}${symbol ? CURRENCY + ' ' : ''}${amountStr(Math.abs(v))}`;
}

/** compact value for chart axes: 1234567 fils -> "12.3k" */
export function amountCompact(fils) {
  const v = (Number(fils) || 0) / 100;
  if (Math.abs(v) >= 1_000_000) return (v / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (Math.abs(v) >= 1000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(Math.round(v * 100) / 100);
}

/** qty numeric(12,3) value -> trimmed string, e.g. 10.500 -> "10.5" */
export function formatQty(q) {
  if (q === null || q === undefined || q === '') return '—';
  const s = String(q);
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}

/** user money text -> integer fils, or null when invalid. */
export function parseMoney(text) {
  if (typeof text !== 'string') return null;
  const cleaned = text.replace(/[,\s]/g, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const neg = cleaned.startsWith('-');
  const [int, frac = ''] = cleaned.replace('-', '').split('.');
  const fils = Number(int) * 100 + Number((frac + '00').slice(0, 2));
  return neg ? -fils : fils;
}

/** user decimal text -> number or null (quantities, up to 3 dp). */
export function parseQty(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const cleaned = text.replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,3})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

const _dubaiDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit'
});

/** Current Dubai date as "YYYY-MM-DD". */
export function todayISO() {
  return _dubaiDate.format(new Date());
}

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  bn: ['জানু', 'ফেব', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুল', 'আগ', 'সেপ', 'অক্টো', 'নভে', 'ডিসে']
};

function lang() {
  return document.body.classList.contains('bn') ? 'bn' : 'en';
}

/** "YYYY-MM-DD" -> "12 Dec 2025" (localized month names). */
export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return String(iso);
  const mo = MONTHS[lang()][m - 1] || m;
  return `${d} ${mo} ${y}`;
}

/** timestamptz -> "12 Dec 2025, 14:35" in Dubai time. */
export function formatDateTime(ts) {
  if (!ts) return '—';
  const dt = new Date(ts);
  const date = _dubaiDate.format(dt);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(dt);
  const [y, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[lang()][m - 1]} ${y}, ${time}`;
}

/** "2025-12" -> "Dec 2025". */
export function monthLabel(ym) {
  const [y, m] = String(ym).split('-').map(Number);
  return `${MONTHS[lang()][m - 1] || m} ${y}`;
}

/** Escape user text before inserting into innerHTML. */
export function escapeHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
