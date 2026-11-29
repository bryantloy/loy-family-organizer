// Training helpers: which drills each boy sees, paces, this week's totals and
// badges. Rows are family.training_log rows (kind run / drill / checkin).
import { DRILLS } from './training-data.mjs';
import { addDays, weekday } from './dates.mjs';

// Runs are logged by the runners. Brooks (7) does games and skills, not mileage.
export const RUNNERS = ['bryson', 'bennett'];

export const EFFORTS = [
  ['easy', 'Easy'],
  ['moderate', 'Moderate'],
  ['hard', 'Hard / race'],
];
export const EFFORT_LABEL = Object.fromEntries(EFFORTS);

export const SPORT_EMOJI = { Soccer: '⚽', 'Flag football': '🏈', Running: '🏃', Baseball: '⚾' };

export function drillsFor(slug) {
  return DRILLS.filter((d) => d.mins > 0 && d.ages.includes(slug));
}

export function isRunner(slug) {
  return RUNNERS.includes(slug);
}

// Minutes per mile as m:ss.
export function pace(miles, minutes) {
  const m = Number(miles);
  const t = Number(minutes);
  if (!(m > 0) || !(t > 0)) return '';
  const s = Math.round((t * 60) / m);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}/mi`;
}

// Monday of the week holding iso.
export function mondayOf(iso) {
  return addDays(iso, -((weekday(iso) + 6) % 7));
}

export function thisWeek(rows, today) {
  const start = mondayOf(today);
  const end = addDays(start, 6);
  const wk = rows.filter((r) => r.on_date >= start && r.on_date <= end);
  const runs = wk.filter((r) => r.kind === 'run');
  return {
    sessions: wk.filter((r) => r.kind !== 'checkin').length,
    runs: runs.length,
    drills: wk.filter((r) => r.kind === 'drill').length,
    miles: Math.round(runs.reduce((n, r) => n + Number(r.miles || 0), 0) * 10) / 10,
  };
}

export function badges(rows) {
  const d = rows.filter((r) => r.kind === 'drill').length;
  const r = rows.filter((x) => x.kind === 'run').length;
  return [
    { name: 'First session', emoji: '🌟', got: d + r >= 1 },
    { name: 'Five training', emoji: '🎯', got: d >= 5 },
    { name: 'Five runs', emoji: '🏃', got: r >= 5 },
    { name: 'Training regular', emoji: '🏅', got: d + r >= 15 },
  ];
}

// One line for the recent list.
export function entryText(row) {
  if (row.kind === 'run') {
    const bits = [pace(row.miles, row.minutes), EFFORT_LABEL[row.effort], row.notes].filter(Boolean);
    return { title: `🏃 ${Number(row.miles)} mi run`, meta: bits.join(' · ') };
  }
  if (row.kind === 'drill') {
    return { title: `${SPORT_EMOJI[row.sport] || '🏅'} ${row.drill_name}`, meta: [row.sport, row.notes].filter(Boolean).join(' · ') };
  }
  return { title: '💬 How I feel', meta: [`Energy ${row.energy}/5`, `Soreness ${row.soreness}/5`, row.notes].filter(Boolean).join(' · ') };
}

export function byNewest(a, b) {
  return b.on_date.localeCompare(a.on_date) || String(b.created_at || '').localeCompare(String(a.created_at || ''));
}
