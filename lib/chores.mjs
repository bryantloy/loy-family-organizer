// Chores on Dad's days (supabase/011_chores.sql). The database decides who
// can tick and OK and works out the XP; this works out the same lists for
// the app, with the same rules as family.chore_turn and family.chore_due.
import { addDays, daysBetween, weekday } from './dates.mjs';
import { houseFor } from './custody.mjs';

export const TURN_START = '2026-11-30';

export const PARTS = [
  ['morning', 'Morning'],
  ['afternoon', 'After school'],
  ['evening', 'Evening'],
  ['anytime', 'Anytime'],
];
export const PART_LABEL = Object.fromEntries(PARTS);

export const DAY_SETS = [
  ['every', 'Every day', [0, 1, 2, 3, 4, 5, 6]],
  ['school', 'School nights', [0, 1, 2, 3, 4]],
  ['weekdays', 'Weekdays', [1, 2, 3, 4, 5]],
];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// "Every day", "School nights", or "Mon, Thu".
export function daysText(days) {
  const s = [...days].sort((a, b) => a - b).join();
  const named = DAY_SETS.find(([, , d]) => d.join() === s);
  return named ? named[1] : [...days].sort((a, b) => a - b).map((d) => DAY_SHORT[d]).join(', ');
}

const mod = (a, n) => ((a % n) + n) % n;

// Whose turn a "rotate" chore is: the boys take turns in the order listed,
// one day each, counted from Mon Nov 30, 2026.
export function turnOf(chore, d) {
  const ids = chore.member_ids || [];
  if (!ids.length) return null;
  return ids[mod(daysBetween(TURN_START, d) + (chore.turn_offset || 0), ids.length)];
}

// Which house a chore belongs to that day: where they slept the night before
// for a morning chore, where they sleep that night for any other.
// Same as family.chore_house.
export function choreHouse(chore, d, pattern, overrides) {
  const night = chore.part === 'morning' ? addDays(d, -1) : d;
  return houseFor(night, pattern, overrides)?.house || null;
}

// Every chore is Dad's house only unless Dad ticks "Mom's house too".
export const housesOf = (chore) => (chore.houses?.length ? chore.houses : ['dad']);

export function isDue(chore, memberId, d, pattern, overrides) {
  return !!chore.active
    && chore.days.includes(weekday(d))
    && chore.member_ids.includes(memberId)
    && (chore.mode === 'each' || turnOf(chore, d) === memberId)
    && housesOf(chore).includes(choreHouse(chore, d, pattern, overrides));
}

// Can this grown-up OK (or tick) a chore that day? Dad always; Mom on her
// house's days. Same rule as family.chore_done and family.chore_ok.
export function canApprove(me, chore, d, pattern, overrides) {
  if (me?.role === 'parent') return true;
  return me?.role === 'coparent' && choreHouse(chore, d, pattern, overrides) === 'mom';
}

// A boy's chores for one day, morning first.
export function choresFor(chores, memberId, d, pattern, overrides) {
  const order = Object.fromEntries(PARTS.map(([k], i) => [k, i]));
  return chores
    .filter((c) => isDue(c, memberId, d, pattern, overrides))
    .sort((a, b) => (order[a.part] ?? 9) - (order[b.part] ?? 9) || a.sort - b.sort || a.name.localeCompare(b.name));
}

// The next day this boy has chores, within 3 weeks.
export function nextChoreDay(chores, memberId, today, pattern, overrides) {
  for (let i = 1; i <= 21; i++) {
    const d = addDays(today, i);
    if (chores.some((c) => !c.as_needed && isDue(c, memberId, d, pattern, overrides))) return d;
  }
  return null;
}

// Where each chore stands for one boy and day: 'open', 'done' or 'ok'.
export function choreState(list, checks, memberId, d) {
  const mine = new Map(checks.filter((k) => k.member_id === memberId && k.on_date === d).map((k) => [k.chore_id, k]));
  const state = Object.fromEntries(list.map((c) => {
    const k = mine.get(c.id);
    return [c.id, !k ? 'open' : k.ok_at ? 'ok' : 'done'];
  }));
  const required = list.filter((c) => !c.as_needed);
  return {
    state,
    total: required.length,
    finished: required.filter((c) => state[c.id] !== 'open').length,
    waiting: Object.values(state).filter((v) => v === 'done').length,
  };
}

// Checks the boys marked done that Dad hasn't OK'd yet.
export function waitingChecks(checks) {
  return checks.filter((k) => !k.ok_at);
}

// More ideas Dad can add with one tap (from the Nov 30 chat). Yard work and
// cooking are left out for now at Bryant's ask.
export const CHORE_IDEAS = [
  { name: 'Make your bed', emoji: '🛏️', xp: 5, days: [0, 1, 2, 3, 4, 5, 6], part: 'morning', who: ['brooks'] },
  { name: 'Put your toys away', emoji: '🧸', xp: 5, days: [0, 1, 2, 3, 4, 5, 6], part: 'evening', who: ['brooks'] },
  { name: 'Line up shoes by the door', emoji: '👟', xp: 5, days: [0, 1, 2, 3, 4, 5, 6], part: 'evening', who: ['brooks'] },
  { name: 'Match socks', emoji: '🧦', xp: 5, days: [0, 1, 2, 3, 4, 5, 6], part: 'anytime', who: ['brooks'], as_needed: true },
  { name: 'Clear your trash out of the car', emoji: '🚗', xp: 5, days: [0, 1, 2, 3, 4, 5, 6], part: 'anytime', who: ['brooks'], as_needed: true },
  { name: 'Run a load of your laundry', emoji: '🧼', xp: 15, days: [6], part: 'anytime', who: ['bryson', 'bennett'] },
  { name: 'Wipe the bathroom sink, swap towels', emoji: '🚿', xp: 10, days: [0], part: 'anytime', who: ['bryson', 'bennett'] },
  { name: 'Skim the pool and empty the basket', emoji: '🍃', xp: 10, days: [6], part: 'anytime', who: ['bryson', 'bennett'], mode: 'rotate' },
  { name: 'Vacuum or sweep one room', emoji: '🧹', xp: 15, days: [6], part: 'anytime', who: ['bryson', 'bennett'] },
];
