import { test } from 'node:test';
import assert from 'node:assert/strict';
import { turnOf, isDue, choresFor, choreState, nextChoreDay, daysText, canApprove, CHORE_IDEAS } from './chores.mjs';

const pattern = { anchor_date: '2026-11-13', anchor_house: 'dad' };
const none = new Map();
const [A, B, C] = ['bryson', 'bennett', 'brooks'];
const every = [0, 1, 2, 3, 4, 5, 6];
const chore = (x) => ({ active: true, days: every, part: 'evening', mode: 'each', turn_offset: 0, as_needed: false, sort: 0, ...x });

test('dinner jobs: each night every boy has a different one', () => {
  const jobs = [0, 1, 2].map((o) => chore({ id: `j${o}`, name: `j${o}`, member_ids: [A, B, C], mode: 'rotate', turn_offset: o }));
  for (const d of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-11']) {
    const who = jobs.map((j) => turnOf(j, d));
    assert.equal(new Set(who).size, 3, d);
  }
  assert.equal(turnOf(jobs[0], '2026-11-30'), A);
  assert.equal(turnOf(jobs[0], '2026-12-01'), B);
  assert.equal(turnOf(jobs[0], '2026-11-29'), C); // before the start date still works
});

test('the boy who takes the cans out brings them back in', () => {
  const out = chore({ member_ids: [A, B], mode: 'rotate', days: [1, 4] });
  const back = chore({ member_ids: [A, B], mode: 'rotate', days: [2, 5], turn_offset: 1, part: 'afternoon' });
  for (const [mon, tue] of [['2026-11-30', '2026-12-01'], ['2026-12-03', '2026-12-04'], ['2026-12-14', '2026-12-15']]) {
    assert.equal(turnOf(out, mon), turnOf(back, tue));
  }
});

test("chores only on Dad's days; mornings go by the night before", () => {
  const eve = chore({ member_ids: [A] });
  const morn = chore({ member_ids: [A], part: 'morning' });
  assert.equal(isDue(eve, A, '2026-12-03', pattern, none), true);
  assert.equal(isDue(eve, A, '2026-12-04', pattern, none), false); // Fri night is at Mom's
  assert.equal(isDue(morn, A, '2026-12-04', pattern, none), true); // woke up at Dad's
  assert.equal(isDue(morn, A, '2026-12-11', pattern, none), false); // woke up at Mom's
  assert.equal(isDue(eve, A, '2026-12-11', pattern, none), true);
  assert.equal(isDue(eve, B, '2026-12-03', pattern, none), false); // not his
});

test("Mom's house too, once Dad turns it on", () => {
  const c = chore({ member_ids: [A], houses: ['dad', 'mom'] });
  assert.equal(isDue(c, A, '2026-12-07', pattern, none), true);
  assert.equal(canApprove({ role: 'coparent' }, c, '2026-12-07', pattern, none), true);
  assert.equal(canApprove({ role: 'coparent' }, c, '2026-12-03', pattern, none), false);
  assert.equal(canApprove({ role: 'parent' }, c, '2026-12-03', pattern, none), true);
});

test('days and the list order', () => {
  const list = choresFor([
    chore({ id: 'e', name: 'Eve', member_ids: [A], sort: 1 }),
    chore({ id: 'm', name: 'Morn', member_ids: [A], part: 'morning', sort: 9 }),
    chore({ id: 's', name: 'School', member_ids: [A], days: [0, 1, 2, 3, 4] }),
    chore({ id: 'x', name: 'Off', member_ids: [A], active: false }),
  ], A, '2026-12-02', pattern, none);
  assert.deepEqual(list.map((c) => c.id), ['m', 's', 'e']);
  assert.equal(daysText([0, 1, 2, 3, 4]), 'School nights');
  assert.equal(daysText([4, 1]), 'Mon, Thu');
});

test('state: as-needed chores never count against him', () => {
  const list = [chore({ id: 'a', member_ids: [A] }), chore({ id: 'b', member_ids: [A] }), chore({ id: 'n', member_ids: [A], as_needed: true })];
  const checks = [
    { chore_id: 'a', member_id: A, on_date: '2026-12-02', ok_at: '2026-12-02T20:00:00Z' },
    { chore_id: 'n', member_id: A, on_date: '2026-12-02', ok_at: null },
    { chore_id: 'b', member_id: A, on_date: '2026-12-01', ok_at: null },
  ];
  const s = choreState(list, checks, A, '2026-12-02');
  assert.deepEqual(s.state, { a: 'ok', b: 'open', n: 'done' });
  assert.equal(s.total, 2); assert.equal(s.finished, 1); assert.equal(s.waiting, 1);
});

test('next chore day skips the week at Mom\'s', () => {
  const list = [chore({ id: 'a', member_ids: [A] })];
  assert.equal(nextChoreDay(list, A, '2026-12-04', pattern, none), '2026-12-11');
  assert.equal(nextChoreDay(list, A, '2026-12-01', pattern, none), '2026-12-02');
});

test('ideas leave out yard work and cooking', () => {
  assert.ok(CHORE_IDEAS.every((i) => !/yard|cook|mow|rake/i.test(i.name)));
});
