import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packingSwitch, isSwitch, listFor, packingState } from './packing.mjs';

const pattern = { anchor_date: '2026-11-13', anchor_house: 'dad' };
const none = new Map();

test('switch days are the Friday handoffs', () => {
  assert.equal(isSwitch('2026-12-04', pattern, none), true);
  assert.equal(isSwitch('2026-12-05', pattern, none), false);
  assert.equal(isSwitch('2026-12-11', pattern, none), true);
});

test('the list is for the next switch, the switch day itself, or the day after', () => {
  assert.deepEqual(packingSwitch('2026-11-29', pattern, none), { date: '2026-12-04', house: 'mom', past: false });
  assert.deepEqual(packingSwitch('2026-12-04', pattern, none), { date: '2026-12-04', house: 'mom', past: false });
  assert.deepEqual(packingSwitch('2026-12-05', pattern, none), { date: '2026-12-04', house: 'mom', past: true });
  assert.deepEqual(packingSwitch('2026-12-06', pattern, none), { date: '2026-12-11', house: 'dad', past: false });
});

test('an override moves the switch', () => {
  const o = new Map([['2026-12-04', { house: 'dad' }]]);
  assert.deepEqual(packingSwitch('2026-11-29', pattern, o), { date: '2026-12-05', house: 'mom', past: false });
});

const items = [
  { id: 'a', member_id: 'b1', category: 'sports', name: 'Shoes', sort: 2, active: true, switch_on: null },
  { id: 'b', member_id: 'b1', category: 'school', name: 'Backpack', sort: 1, active: true, switch_on: null },
  { id: 'c', member_id: 'b1', category: 'sports', name: 'Jerseys', sort: 9, active: true, switch_on: '2026-12-04' },
  { id: 'd', member_id: 'b1', category: 'other', name: 'Old', sort: 1, active: false, switch_on: null },
  { id: 'e', member_id: 'b2', category: 'school', name: 'Not his', sort: 1, active: true, switch_on: null },
];

test('list: his active items plus one-offs for this switch, school first', () => {
  assert.deepEqual(listFor(items, 'b1', '2026-12-04').map((i) => i.id), ['b', 'a', 'c']);
  assert.deepEqual(listFor(items, 'b1', '2026-12-11').map((i) => i.id), ['b', 'a']);
});

test('state counts packed and verified for this switch only', () => {
  const list = listFor(items, 'b1', '2026-12-04');
  const checks = [
    { item_id: 'b', switch_on: '2026-12-04', verified_at: '2026-12-04T20:00:00Z' },
    { item_id: 'a', switch_on: '2026-12-04', verified_at: null },
    { item_id: 'c', switch_on: '2026-11-27', verified_at: null },
  ];
  const s = packingState(list, checks, '2026-12-04');
  assert.deepEqual(s.state, { b: 'verified', a: 'packed', c: 'open' });
  assert.equal(s.total, 3); assert.equal(s.packed, 2); assert.equal(s.verified, 1); assert.equal(s.waiting, 1);
});
