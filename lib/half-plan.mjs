// Bennett's race plan: 7 weeks, 4 runs a week, built Nov 29, 2026 for the
// half marathon. On Dec 15 his mom forwarded the race's reply moving his entry
// to the 10K (goal 45 minutes), so weeks 3 to 7 became a 10K plan: shorter
// long runs and a few short pieces at goal pace. Weeks 1 and 2 stay as run.
// Static content (nothing saved). The app ticks a planned run off when a run
// is logged in family.training_log that week (see matchRuns).
// Rules from Bryant: about 4 runs a week, no runs on soccer days (MS soccer
// practices Tuesday and Thursday), long runs on the weekend. Works at either
// house: any safe route or a treadmill.
import { addDays, daysBetween, fmt } from './dates.mjs';

export const HALF_PLAN = {
  slug: 'bennett',
  race: {
    name: "Rock 'n' Roll Arizona 10K",
    short: '10K',
    miles: 6.2,
    goal: '45 minutes (about 7:15 a mile)',
    date: '2027-01-17',
    start: '7:00 AM',
    place: 'Starts on Mill Avenue, north of Curry Road, in Tempe, Arizona',
  },
  rules: [
    'No running on soccer days (Tuesday and Thursday practice).',
    'Long run on Saturday or Sunday, whichever works at that house.',
    'If a soccer game lands on a run day, skip that run. Never make it up by doubling.',
    'Easy means easy. You should be able to talk the whole time.',
    'Sore legs are normal. Pain in one spot (shin, knee, foot, hip) is not: stop and tell Dad or Mom.',
  ],
  // start = Monday of the week. day = days after Monday (0 Mon, 2 Wed, 4 Fri,
  // 5 Sat, 6 Sun). type keys RUN_HELP in drill-help.mjs.
  weeks: [
    {
      start: '2026-11-30', focus: 'Get rolling',
      runs: [
        { day: 0, type: 'easy', miles: 2 },
        { day: 2, type: 'strides', miles: 2.5, strides: 4 },
        { day: 4, type: 'easy', miles: 2 },
        { day: 5, type: 'long', miles: 4, weekend: true },
      ],
    },
    {
      start: '2026-12-07', focus: 'Build',
      runs: [
        { day: 0, type: 'easy', miles: 2.5 },
        { day: 2, type: 'strides', miles: 3, strides: 4 },
        { day: 4, type: 'easy', miles: 2 },
        { day: 5, type: 'long', miles: 5, weekend: true },
      ],
    },
    {
      start: '2026-12-14', focus: 'Switch to the 10K',
      runs: [
        { day: 0, type: 'easy', miles: 3 },
        { day: 2, type: 'steady', miles: 3, note: '1 mile easy, 1 mile steady, 1 mile easy' },
        { day: 4, type: 'easy', miles: 2 },
        { day: 5, type: 'long', miles: 5, weekend: true },
      ],
    },
    {
      start: '2026-12-21', focus: 'Christmas week',
      runs: [
        { day: 0, type: 'easy', miles: 3 },
        { day: 2, type: 'strides', miles: 3, strides: 6 },
        { day: 4, type: 'easy', miles: 2, note: 'Christmas Day: run Thursday instead, or skip it' },
        { day: 5, type: 'long', miles: 6, weekend: true },
      ],
    },
    {
      start: '2026-12-28', focus: 'Practice race pace',
      runs: [
        { day: 0, type: 'easy', miles: 3 },
        { day: 2, type: 'pace', miles: 3.5, note: '1 mile easy, then 3 x half a mile at race pace with 2 minutes of easy jogging between, then easy to finish' },
        { day: 4, type: 'easy', miles: 2.5, note: "New Year's Day: any time that day, or skip it" },
        { day: 5, type: 'long', miles: 6.5, weekend: true, note: 'Longest run of the plan. Practice race morning: same breakfast, same shoes' },
      ],
    },
    {
      start: '2027-01-04', focus: 'Sharpen up',
      runs: [
        { day: 0, type: 'easy', miles: 3 },
        { day: 2, type: 'pace', miles: 3, note: '1 mile easy, then 2 x three-quarters of a mile at race pace with 3 minutes of easy jogging between, then easy to finish' },
        { day: 4, type: 'easy', miles: 2 },
        { day: 5, type: 'long', miles: 5, weekend: true, note: 'Shorter on purpose, so your legs are fresh for race day' },
      ],
    },
    {
      start: '2027-01-11', focus: 'Race week',
      runs: [
        { day: 0, type: 'strides', miles: 2.5, strides: 4 },
        { day: 2, type: 'easy', miles: 2 },
        { day: 5, type: 'shakeout', miles: 1.5, note: 'Before or after picking up your race bib' },
        { day: 6, type: 'race', miles: 6.2, note: 'Start 7:00 AM in Tempe' },
      ],
    },
  ],
};

export function hasPlan(slug) {
  return slug === HALF_PLAN.slug;
}

export function runDate(week, run) {
  return addDays(week.start, run.day);
}

// Which week of the plan holds iso (before the plan: week 0; after: last).
export function weekIndex(iso, plan = HALF_PLAN) {
  const { weeks } = plan;
  if (iso < weeks[0].start) return 0;
  for (let i = weeks.length - 1; i >= 0; i--) if (iso >= weeks[i].start) return i;
  return 0;
}

export function daysToRace(iso, plan = HALF_PLAN) {
  return daysBetween(iso, plan.race.date);
}

export function weekMiles(week) {
  return Math.round(week.runs.reduce((n, r) => n + r.miles, 0) * 10) / 10;
}

export function dayName(week, run) {
  if (run.weekend) return 'Sat or Sun';
  return fmt(runDate(week, run), { weekday: 'short' });
}

// Tick planned runs off with the runs logged that week (Mon to Sun). Each
// logged run counts for the nearest planned run not already ticked (ties go
// to the earlier one). Returns a Set of indexes into week.runs.
export function matchRuns(week, rows, memberId) {
  const end = addDays(week.start, 6);
  const logged = rows
    .filter((r) => r.kind === 'run' && r.member_id === memberId && r.on_date >= week.start && r.on_date <= end)
    .map((r) => r.on_date)
    .sort();
  const done = new Set();
  for (const d of logged) {
    const off = daysBetween(week.start, d);
    let best = -1;
    let gap = Infinity;
    week.runs.forEach((run, i) => {
      if (done.has(i)) return;
      const g = run.weekend ? Math.min(Math.abs(off - 5), Math.abs(off - 6)) : Math.abs(off - run.day);
      if (g < gap) { gap = g; best = i; }
    });
    if (best >= 0) done.add(best);
  }
  return done;
}

// The words for one planned run, e.g. "2.5 mi easy + 4 strides".
export function runLabel(run) {
  const mi = `${run.miles} mi`;
  if (run.type === 'strides') return `${mi} easy + ${run.strides} strides`;
  if (run.type === 'race') return `${run.miles} mi race!`;
  if (run.type === 'pace') return `${mi} with race-pace pieces`;
  return `${mi} ${run.type === 'long' ? 'long run' : run.type}`;
}

// Run-day phone nudges (supabase/013_run_nudges.sql holds the same rows; a
// test checks they match). Weekdays at 3:45 PM, after school; weekends at
// 9 AM. The weekend long run is nudged Saturday, and again Sunday only if no
// run was logged since Saturday. A nudge is skipped once a run is logged in
// its window. No nudge on race day or on Christmas and New Year's Day.
export const NUDGE_TIMES = { weekday: '15:45', weekend: '09:00' };
export const NO_NUDGE = ['2026-12-25', '2027-01-01'];

export function nudges(plan = HALF_PLAN) {
  const out = [];
  for (const week of plan.weeks) {
    for (const run of week.runs) {
      if (run.type === 'race') continue;
      const d = runDate(week, run);
      if (NO_NUDGE.includes(d)) continue;
      const at = run.day >= 5 ? NUDGE_TIMES.weekend : NUDGE_TIMES.weekday;
      if (run.weekend) {
        out.push({ on_date: d, at, from: d, body: `🛣️ Long run day: ${run.miles} mi, today or tomorrow. Log it in the app when you're done.` });
        const sun = addDays(d, 1);
        out.push({ on_date: sun, at, from: d, body: `🛣️ Your ${run.miles} mi long run is still to do. Log it in the app when you're done.` });
      } else if (run.type === 'shakeout') {
        out.push({ on_date: d, at, from: d, body: `🪶 Shakeout: ${run.miles} mi very easy before race day. Log it in the app when you're done.` });
      } else {
        out.push({ on_date: d, at, from: d, body: `🏃 Run day: ${runLabel(run)}. Log it in the app when you're done.` });
      }
    }
  }
  return out;
}

// The SQL values block for nudges(), one row per line.
export function nudgeSqlValues(plan = HALF_PLAN) {
  const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
  return nudges(plan).map((n) => `  (${q(n.on_date)}, ${q(n.at)}, ${q(n.from)}, ${q(n.body)})`).join(',\n');
}
