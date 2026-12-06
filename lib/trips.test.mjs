import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tripsToShow, tripWhen, legLines } from './trips.mjs';

const atl = {
  title: 'Atlanta work trip',
  starts_on: '2026-12-06',
  ends_on: '2026-12-10',
  legs: [
    { on: '2026-12-06', flight: 'Delta 3067', from: 'Pensacola', leaves: '8:00 AM CT', to: 'Atlanta', lands: '10:18 AM ET' },
    { on: '2026-12-10', flight: 'Delta 3103', from: 'Atlanta', leaves: '8:10 AM ET', to: 'Pensacola', lands: '8:29 AM CT' },
  ],
};

test('shows from two weeks before through the last day', () => {
  assert.equal(tripsToShow([atl], '2026-11-21').length, 0);
  assert.equal(tripsToShow([atl], '2026-11-22').length, 1);
  assert.equal(tripsToShow([atl], '2026-12-04').length, 1);
  assert.equal(tripsToShow([atl], '2026-12-10').length, 1);
  assert.equal(tripsToShow([atl], '2026-12-11').length, 0);
  assert.deepEqual(tripsToShow(null, '2026-12-04'), []);
});

test('wording before, during and on the way home', () => {
  assert.equal(tripWhen(atl, '2026-11-25'), 'Away Sun, Dec 6 to Thu, Dec 10');
  assert.equal(tripWhen(atl, '2026-12-04'), 'Away Sun, Dec 6 to Thu, Dec 10 (in 2 days)');
  assert.equal(tripWhen(atl, '2026-12-05'), 'Away Sun, Dec 6 to Thu, Dec 10 (tomorrow)');
  assert.equal(tripWhen(atl, '2026-12-08'), 'Away now, back Thu, Dec 10');
  assert.equal(tripWhen(atl, '2026-12-10'), 'Flying home today, Thu, Dec 10');
});

test('flight lines', () => {
  assert.deepEqual(legLines(atl.legs[0]), ['Sun, Dec 6 · Delta 3067', 'Pensacola 8:00 AM CT → Atlanta 10:18 AM ET']);
});

import { centralTime, tripEntries } from './trips.mjs';

test('times turn into Central for the calendar', () => {
  assert.equal(centralTime('8:00 AM CT'), '08:00');
  assert.equal(centralTime('8:10 AM ET'), '07:10');
  assert.equal(centralTime('12:15 PM ET'), '11:15');
  assert.equal(centralTime('soon'), null);
});

test('one calendar entry per flight, the trip name on days between', () => {
  const e = tripEntries([{ ...atl, id: 't1', member_id: 'dad' }]);
  assert.deepEqual(e.map((x) => [x.due_on, x.due_time, x.title]), [
    ['2026-12-06', '08:00', 'Flight to Atlanta'],
    ['2026-12-10', '07:10', 'Flight to Pensacola'],
    ['2026-12-07', null, 'Atlanta work trip'],
    ['2026-12-08', null, 'Atlanta work trip'],
    ['2026-12-09', null, 'Atlanta work trip'],
  ]);
  assert.ok(e.every((x) => x.team && x.kind === 'trip' && x.member_ids[0] === 'dad'));
  assert.equal(e[0].detail, 'Delta 3067 · leaves Pensacola 8:00 AM CT, lands 10:18 AM ET');
  assert.deepEqual(tripEntries(null), []);
});
