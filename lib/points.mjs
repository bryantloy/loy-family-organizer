// Points and rewards helpers. The bank itself is worked out in the database
// (family.my_points); this only picks days and words things for the app.
import { addDays, weekday } from './dates.mjs';
import { houseFor } from './custody.mjs';

// Days a boy can pick for a reward: Dad's nights in the next 5 weeks
// (Saturdays only for the Saturday activity). Same rule as family.reward_ask.
export function rewardDays(reward, today, pattern, overrides, span = 35) {
  if (!reward || reward.pick === 'none') return [];
  const out = [];
  for (let i = 0; i <= span; i++) {
    const d = addDays(today, i);
    if (houseFor(d, pattern, overrides)?.house !== 'dad') continue;
    if (reward.pick === 'dad_saturday' && weekday(d) !== 6) continue;
    out.push(d);
  }
  return out;
}

export function shortBy(bank, reward) {
  const left = (reward?.cost || 0) - (bank?.available || 0);
  return left > 0 ? left : 0;
}

export const STATUS_TEXT = {
  pending: 'Waiting for Dad',
  approved: 'Approved',
  declined: 'Not this time',
  cancelled: 'Cancelled',
};
