import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drillsFor, isRunner, pace, mondayOf, thisWeek, badges, entryText, byNewest } from './training.mjs';
import { DRILLS, PRACTICE_FUNDAMENTALS, PRACTICE_AGILITY, COACH_DRILLS } from './training-data.mjs';

test('drills per boy', () => {
  const ids = (slug) => drillsFor(slug).map((d) => d.id);
  assert.ok(ids('brooks').includes('flag-catch'));
  assert.ok(!ids('brooks').includes('run-easy'));
  assert.ok(!ids('brooks').includes('base-preview'), 'coming-soon drill hidden');
  assert.deepEqual(ids('bryson'), ['run-easy', 'run-strides']);
  assert.ok(ids('bennett').includes('run-strides'));
  assert.ok(ids('bennett').includes('soc-first'));
  assert.equal(drillsFor('bryant').length, 0);
  assert.equal(isRunner('bennett'), true);
  assert.equal(isRunner('brooks'), false);
});

test('practice plans add up to an hour', () => {
  assert.equal(PRACTICE_FUNDAMENTALS.reduce((n, p) => n + p.min, 0), 60);
  assert.equal(PRACTICE_AGILITY.reduce((n, p) => n + p.min, 0), 60);
  assert.equal(COACH_DRILLS.length, 16);
  assert.equal(DRILLS.length, 18);
});

test('pace', () => {
  assert.equal(pace(3, 24), '8:00/mi');
  assert.equal(pace(2.5, 24), '9:36/mi');
  assert.equal(pace(0, 24), '');
});

test('week starts Monday', () => {
  assert.equal(mondayOf('2026-11-28'), '2026-11-23'); // Saturday
  assert.equal(mondayOf('2026-11-30'), '2026-11-30'); // Monday
  assert.equal(mondayOf('2026-11-29'), '2026-11-23'); // Sunday
});

test('this week totals', () => {
  const rows = [
    { kind: 'run', on_date: '2026-11-23', miles: '3.1', minutes: 25 },
    { kind: 'run', on_date: '2026-11-28', miles: 4, minutes: 34 },
    { kind: 'run', on_date: '2026-11-22', miles: 6, minutes: 50 }, // last week
    { kind: 'drill', on_date: '2026-11-27', drill_name: 'Cone Maze' },
    { kind: 'checkin', on_date: '2026-11-27', energy: 4, soreness: 2 },
  ];
  assert.deepEqual(thisWeek(rows, '2026-11-29'), { sessions: 3, runs: 2, drills: 1, miles: 7.1 });
});

test('badges', () => {
  assert.deepEqual(badges([]).map((b) => b.got), [false, false, false, false]);
  const rows = [...Array(5)].map(() => ({ kind: 'drill' }));
  assert.deepEqual(badges(rows).map((b) => b.got), [true, true, false, false]);
});

test('entry text', () => {
  assert.deepEqual(entryText({ kind: 'run', miles: '3.00', minutes: 24, effort: 'easy' }), { title: '🏃 3 mi run', meta: '8:00/mi · Easy' });
  assert.equal(entryText({ kind: 'drill', drill_name: 'Catch Quest', sport: 'Flag football' }).title, '🏈 Catch Quest');
  assert.equal(entryText({ kind: 'checkin', energy: 4, soreness: 2 }).meta, 'Energy 4/5 · Soreness 2/5');
  const sorted = [{ on_date: '2026-11-27', created_at: 'a' }, { on_date: '2026-11-28', created_at: 'a' }].sort(byNewest);
  assert.equal(sorted[0].on_date, '2026-11-28');
});
