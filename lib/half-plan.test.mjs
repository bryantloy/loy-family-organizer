import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF_PLAN, hasPlan, weekIndex, daysToRace, weekMiles, matchRuns, runDate, runLabel } from './half-plan.mjs';
import { RUN_HELP, DRILL_HELP } from './drill-help.mjs';
import { DRILLS } from './training-data.mjs';
import { addDays, weekday } from './dates.mjs';

test('every drill has a what-is-it note', () => {
  for (const d of DRILLS) assert.ok(DRILL_HELP[d.id] && DRILL_HELP[d.id].what, d.id);
});

test('plan shape: Mondays, 4 runs, no soccer days, long runs on weekends, ends on race day', () => {
  const { weeks, race } = HALF_PLAN;
  assert.equal(hasPlan('bennett'), true);
  assert.equal(hasPlan('bryson'), false);
  weeks.forEach((w, i) => {
    assert.equal(weekday(w.start), 1, `week ${i + 1} starts Monday`);
    if (i) assert.equal(w.start, addDays(weeks[i - 1].start, 7));
    assert.equal(w.runs.length, 4);
    for (const r of w.runs) {
      assert.ok(RUN_HELP[r.type], r.type);
      const wd = weekday(runDate(w, r));
      assert.ok(wd !== 2 && wd !== 4, 'no Tuesday or Thursday runs');
      if (r.type === 'long') assert.ok(r.weekend && (wd === 6 || wd === 0));
    }
  });
  const last = weeks.at(-1).runs.at(-1);
  assert.equal(runDate(weeks.at(-1), last), race.date);
  assert.equal(weekday(race.date), 0, 'race is a Sunday');
  // Long runs build to a peak, then taper.
  const longs = weeks.slice(0, -1).map((w) => w.runs.find((r) => r.type === 'long').miles);
  assert.deepEqual(longs, [4, 5, 5, 6, 6.5, 5]);
  assert.equal(last.miles, race.miles);
  assert.equal(race.short, '10K');
  assert.ok(Math.max(...weeks.slice(0, -1).map(weekMiles)) <= 18);
});

test('week and countdown', () => {
  assert.equal(weekIndex('2026-11-29'), 0);
  assert.equal(weekIndex('2026-12-06'), 0);
  assert.equal(weekIndex('2026-12-07'), 1);
  assert.equal(weekIndex('2027-01-17'), 6);
  assert.equal(weekIndex('2027-02-01'), 6);
  assert.equal(daysToRace('2026-11-29'), 49);
  assert.equal(daysToRace('2027-01-17'), 0);
});

test('logged runs tick off the nearest planned run', () => {
  const w = HALF_PLAN.weeks[0];
  const run = (d, member_id = 'b') => ({ kind: 'run', member_id, on_date: d });
  assert.deepEqual([...matchRuns(w, [], 'b')], []);
  // Monday and Sunday: first run and the long run.
  assert.deepEqual([...matchRuns(w, [run('2026-11-30'), run('2026-12-06')], 'b')].sort(), [0, 3]);
  // Two runs on Monday: the second counts for Wednesday's.
  assert.deepEqual([...matchRuns(w, [run('2026-11-30'), run('2026-11-30')], 'b')].sort(), [0, 1]);
  // Another boy's runs, drills, and runs outside the week don't count.
  assert.equal(matchRuns(w, [run('2026-11-30', 'x'), { kind: 'drill', member_id: 'b', on_date: '2026-11-30' }, run('2026-12-07')], 'b').size, 0);
  // Five runs never tick more than four.
  const five = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05'].map((d) => run(d));
  assert.equal(matchRuns(w, five, 'b').size, 4);
});

test('run labels', () => {
  assert.equal(runLabel({ type: 'strides', miles: 2.5, strides: 4 }), '2.5 mi easy + 4 strides');
  assert.equal(runLabel({ type: 'long', miles: 9 }), '9 mi long run');
  assert.equal(runLabel({ type: 'easy', miles: 2 }), '2 mi easy');
  assert.equal(runLabel({ type: 'race', miles: 6.2 }), '6.2 mi race!');
  assert.equal(runLabel({ type: 'pace', miles: 3 }), '3 mi with race-pace pieces');
});

test('run nudges: newest nudge SQL (016) matches the plan', async () => {
  const { nudges, nudgeSqlValues } = await import('./half-plan.mjs');
  const { readFileSync } = await import('node:fs');
  const sql = readFileSync(new URL('../supabase/016_ten_k_plan.sql', import.meta.url), 'utf8');
  assert.ok(sql.includes(nudgeSqlValues()), 'rerun the generator: SQL rows differ from the plan');
  const n = nudges();
  assert.ok(!n.some((x) => ['2026-12-25', '2027-01-01', '2027-01-17'].includes(x.on_date)));
  assert.ok(n.every((x) => x.body.length <= 160));
  const sun = n.find((x) => x.on_date === '2026-12-06');
  assert.equal(sun.from, '2026-12-05');
  assert.equal(sun.at, '09:00');
  assert.equal(n.find((x) => x.on_date === '2026-12-02').at, '15:45');
});
