// Date-range presets, all anchored to today in Asia/Dubai (Mon-Sun week).
// A range is always { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }.
import { todayISO } from './format.js';

function parts(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

function isoOf({ y, m, d }) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function shiftISO(iso, days) {
  const { y, m, d } = parts(iso);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return isoOf({ y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() });
}

export function startOfMonthISO(iso) {
  const { y, m } = parts(iso);
  return isoOf({ y, m, d: 1 });
}

export function endOfMonthISO(iso) {
  const { y, m } = parts(iso);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return isoOf({ y, m, d: last });
}

export function addMonthsISO(iso, k) {
  const { y, m, d } = parts(iso);
  const dt = new Date(Date.UTC(y, m - 1 + k, 1));
  const dim = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
  return isoOf({ y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: Math.min(d, dim) });
}

export function monthKey(iso) { return String(iso).slice(0, 7); }

export function monthParts(ym) { const [y, m] = ym.split('-').map(Number); return { month: m, year: y }; }

/** ascending list of the last n month keys, ending with the current one */
export function lastNMonthKeys(n) {
  const out = [];
  let iso = startOfMonthISO(todayISO());
  for (let i = n - 1; i >= 0; i--) out.push(monthKey(addMonthsISO(iso, -i)));
  return out;
}

export const RANGE_PRESETS = ['today', 'yesterday', 'thisWeek', 'thisMonth', 'lastMonth', 'thisYear', 'custom'];

/** Resolve a preset to a concrete {from,to,label}. custom needs {from,to} passed in. */
export function resolveRange(preset, custom = {}) {
  const today = todayISO();
  const { y, m, d } = parts(today);
  switch (preset) {
    case 'today': return { from: today, to: today, label: 'range.today' };
    case 'yesterday': {
      const yd = shiftISO(today, -1);
      return { from: yd, to: yd, label: 'range.yesterday' };
    }
    case 'thisWeek': {
      const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
      const back = (dow + 6) % 7; // days since Monday
      return { from: shiftISO(today, -back), to: today, label: 'range.thisWeek' };
    }
    case 'thisMonth': return { from: isoOf({ y, m, d: 1 }), to: today, label: 'range.thisMonth' };
    case 'lastMonth': {
      const first = addMonthsISO(isoOf({ y, m, d: 1 }), -1);
      return { from: first, to: endOfMonthISO(first), label: 'range.lastMonth' };
    }
    case 'thisYear': return { from: isoOf({ y, m: 1, d: 1 }), to: today, label: 'range.thisYear' };
    case 'custom': return { from: custom.from || today, to: custom.to || today, label: 'range.custom' };
    default: return { from: isoOf({ y, m, d: 1 }), to: today, label: 'range.thisMonth' };
  }
}
