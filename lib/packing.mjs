// Switch-day packing lists (supabase/009_packing.sql). The database decides
// who can tick and verify and works out the XP; this picks which switch a
// list is for and sorts things for the app.
import { addDays } from './dates.mjs';
import { houseFor, nextChange } from './custody.mjs';

// Same number as family.packing_xp() in the database.
export const PACKING_XP = 5;

export const CATEGORIES = [
  ['school', 'School'],
  ['tech', 'Chargers and tech'],
  ['sports', 'Sports'],
  ['clothes', 'Clothes'],
  ['other', 'Other'],
];
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);

const houseOn = (d, pattern, overrides) => houseFor(d, pattern, overrides)?.house || null;

// A switch day is a night whose house differs from the night before.
export function isSwitch(d, pattern, overrides) {
  const h = houseOn(d, pattern, overrides);
  return !!h && h !== houseOn(addDays(d, -1), pattern, overrides);
}

// Which switch the list is for: today or yesterday if either was a switch
// (so a parent can still check the bag the next morning), else the next one.
// Same window as family.packing_switch_ok (yesterday to 14 days out).
export function packingSwitch(today, pattern, overrides) {
  if (!pattern) return null;
  for (const back of [0, 1]) {
    const d = addDays(today, -back);
    if (isSwitch(d, pattern, overrides)) return { date: d, house: houseOn(d, pattern, overrides), past: back > 0 };
  }
  const next = nextChange(today, pattern, overrides, 14);
  return next ? { date: next.date, house: next.house, past: false } : null;
}

// A boy's list for one switch: his "every switch" items plus one-offs for it.
export function listFor(items, memberId, switchOn) {
  const order = Object.fromEntries(CATEGORIES.map(([k], i) => [k, i]));
  return items
    .filter((i) => i.active && i.member_id === memberId && (!i.switch_on || i.switch_on === switchOn))
    .sort((a, b) => (order[a.category] ?? 9) - (order[b.category] ?? 9) || a.sort - b.sort || a.name.localeCompare(b.name));
}

// Where each item stands for that switch: 'open', 'packed' or 'verified'.
export function packingState(list, checks, switchOn) {
  const byItem = new Map(checks.filter((c) => c.switch_on === switchOn).map((c) => [c.item_id, c]));
  const state = Object.fromEntries(list.map((i) => {
    const c = byItem.get(i.id);
    return [i.id, !c ? 'open' : c.verified_at ? 'verified' : 'packed'];
  }));
  const vals = Object.values(state);
  return {
    state,
    total: list.length,
    packed: vals.filter((v) => v !== 'open').length,
    verified: vals.filter((v) => v === 'verified').length,
    waiting: vals.filter((v) => v === 'packed').length,
  };
}
