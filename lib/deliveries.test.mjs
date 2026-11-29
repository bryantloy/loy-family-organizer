import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whenText, isLate, splitDeliveries } from './deliveries.mjs';

const today = '2026-11-28';

test('when text', () => {
  assert.equal(whenText({ status: 'in_transit', expected_on: '2026-11-28' }, today), 'Expected today');
  assert.equal(whenText({ status: 'in_transit', expected_on: '2026-11-29' }, today), 'Expected tomorrow');
  assert.equal(whenText({ status: 'shipped', expected_on: '2026-12-02' }, today), 'Expected Wed, Dec 2');
  assert.equal(whenText({ status: 'in_transit', expected_on: '2026-11-26' }, today), 'Was due Thu, Nov 26');
  assert.equal(whenText({ status: 'preparing', expected_on: null }, today), 'No date yet');
  assert.equal(whenText({ status: 'out_for_delivery', expected_on: '2026-11-27' }, today), 'Coming today');
  assert.equal(whenText({ status: 'delivered', delivered_on: '2026-11-27' }, today), 'Arrived yesterday');
});

test('late', () => {
  assert.equal(isLate({ status: 'in_transit', expected_on: '2026-11-27' }, today), true);
  assert.equal(isLate({ status: 'in_transit', expected_on: '2026-11-28' }, today), false);
  assert.equal(isLate({ status: 'delayed', expected_on: null }, today), true);
  assert.equal(isLate({ status: 'delivered', expected_on: '2026-11-01' }, today), false);
});

test('split and order', () => {
  const rows = [
    { id: 1, merchant: 'B', status: 'in_transit', expected_on: '2026-12-02' },
    { id: 2, merchant: 'A', status: 'preparing', expected_on: null },
    { id: 3, merchant: 'C', status: 'out_for_delivery', expected_on: '2026-12-05' },
    { id: 4, merchant: 'D', status: 'in_transit', expected_on: '2026-11-29' },
    { id: 5, merchant: 'E', status: 'delivered', delivered_on: '2026-11-27' },
    { id: 6, merchant: 'F', status: 'delivered', delivered_on: '2026-11-20' },
    { id: 7, merchant: 'G', status: 'in_transit', expected_on: '2026-11-29', hidden: true },
  ];
  const { onTheWay, arrived } = splitDeliveries(rows, today);
  assert.deepEqual(onTheWay.map((d) => d.id), [3, 4, 1, 2]);
  assert.deepEqual(arrived.map((d) => d.id), [5]);
});
