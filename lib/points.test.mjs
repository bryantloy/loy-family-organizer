import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rewardDays, shortBy } from './points.mjs';

const pattern = { anchor_date: '2026-11-13', anchor_house: 'dad' };

test('reward days are Dad nights only', () => {
  const days = rewardDays({ pick: 'dad_night' }, '2026-11-28', pattern, new Map(), 13);
  assert.deepEqual(days, ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-11']);
});

test('Saturday activity: Dad Saturdays only, overrides respected', () => {
  const o = new Map([['2026-12-12', { house: 'mom' }], ['2026-12-05', { house: 'dad' }]]);
  const days = rewardDays({ pick: 'dad_saturday' }, '2026-11-28', pattern, o, 21);
  assert.deepEqual(days, ['2026-11-28', '2026-12-05']);
});

test('no date needed', () => {
  assert.deepEqual(rewardDays({ pick: 'none' }, '2026-11-28', pattern, new Map()), []);
});

test('short by', () => {
  assert.equal(shortBy({ available: 50 }, { cost: 80 }), 30);
  assert.equal(shortBy({ available: 90 }, { cost: 80 }), 0);
});
