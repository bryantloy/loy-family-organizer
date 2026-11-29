// Dad's Deliveries list: how each package reads on his tab.
import { addDays, daysBetween, fmt } from './dates.mjs';

export const STATUS = {
  ordered: 'Ordered',
  preparing: 'Getting ready',
  shipped: 'Shipped',
  in_transit: 'On the way',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  delayed: 'Delayed',
  problem: 'Problem',
};

// Delivered packages stay in the "Arrived" list this many days.
export const ARRIVED_DAYS = 3;

// One short line about when it comes.
export function whenText(d, today) {
  if (d.status === 'delivered') {
    if (!d.delivered_on) return 'Arrived';
    if (d.delivered_on === today) return 'Arrived today';
    if (d.delivered_on === addDays(today, -1)) return 'Arrived yesterday';
    return `Arrived ${fmt(d.delivered_on)}`;
  }
  if (d.status === 'out_for_delivery') return 'Coming today';
  if (!d.expected_on) return 'No date yet';
  const n = daysBetween(today, d.expected_on);
  if (n < 0) return `Was due ${fmt(d.expected_on)}`;
  if (n === 0) return 'Expected today';
  if (n === 1) return 'Expected tomorrow';
  return `Expected ${fmt(d.expected_on)}`;
}

// Running late or stuck: show it in red.
export function isLate(d, today) {
  if (d.status === 'delivered') return false;
  if (d.status === 'delayed' || d.status === 'problem') return true;
  return !!d.expected_on && d.expected_on < today && d.status !== 'out_for_delivery';
}

// Soonest first; out for delivery on top, no date last.
function rank(d) {
  if (d.status === 'out_for_delivery') return '0';
  return d.expected_on ? `1${d.expected_on}` : '2';
}

export function splitDeliveries(rows, today) {
  const shown = (rows || []).filter((d) => !d.hidden);
  const onTheWay = shown
    .filter((d) => d.status !== 'delivered')
    .sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : (a.merchant || '').localeCompare(b.merchant || '')));
  const since = addDays(today, -ARRIVED_DAYS);
  const arrived = shown
    .filter((d) => d.status === 'delivered' && (!d.delivered_on || d.delivered_on >= since))
    .sort((a, b) => ((b.delivered_on || '') < (a.delivered_on || '') ? -1 : 1));
  return { onTheWay, arrived };
}
