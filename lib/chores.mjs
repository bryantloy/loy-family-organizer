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

// How a chore with more than one boy is shared: each does it, they take
// turns one day each, or it shows for all of them and the first one to tap
// Done gets it (supabase/012_chores_v2.sql).
export const MODES = [
  ['each', 'Each of them'],
  ['rotate', 'Take turns, one a day'],
  ['first', "Whoever's first"],
];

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
    && (chore.mode !== 'rotate' || turnOf(chore, d) === memberId)
    && housesOf(chore).includes(choreHouse(chore, d, pattern, overrides));
}

// A school day: Monday to Friday and not in the days off Dad listed
// (family.no_school_days). Same as family.school_day.
export function isSchoolDay(d, daysOff = []) {
  const w = weekday(d);
  return w >= 1 && w <= 5 && !daysOff.some((x) => (x.day || x) === d);
}

// Does this chore's phone alert go out that day? (It still has to be due and
// not done.) A "school days only" alert skips weekends and days off.
export function alertsOn(chore, d, daysOff = []) {
  return !!chore.remind_at && (!chore.remind_school_days || isSchoolDay(d, daysOff));
}

// Days off as runs of dates: [{ from, to, note }], in order.
export function dayOffRuns(daysOff = []) {
  const sorted = [...daysOff].sort((a, b) => (a.day < b.day ? -1 : 1));
  const runs = [];
  for (const x of sorted) {
    const last = runs[runs.length - 1];
    if (last && addDays(last.to, 1) === x.day && (last.note || '') === (x.note || '')) last.to = x.day;
    else runs.push({ from: x.day, to: x.day, note: x.note || '' });
  }
  return runs;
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

// Where each chore stands for one boy and day: 'open', 'done', 'ok', or
// 'taken' (a "whoever's first" chore a brother already did; it doesn't count
// for him). takenBy says which brother.
export function choreState(list, checks, memberId, d) {
  const today = checks.filter((k) => k.on_date === d);
  const mine = new Map(today.filter((k) => k.member_id === memberId).map((k) => [k.chore_id, k]));
  const takenBy = {};
  const state = Object.fromEntries(list.map((c) => {
    const k = mine.get(c.id);
    if (k) return [c.id, k.ok_at ? 'ok' : 'done'];
    const other = c.mode === 'first' && today.find((x) => x.chore_id === c.id && x.member_id !== memberId);
    if (other) {
      takenBy[c.id] = other.member_id;
      return [c.id, 'taken'];
    }
    return [c.id, 'open'];
  }));
  const required = list.filter((c) => !c.as_needed && state[c.id] !== 'taken');
  return {
    state,
    takenBy,
    total: required.length,
    finished: required.filter((c) => state[c.id] !== 'open').length,
    waiting: Object.values(state).filter((v) => v === 'done').length,
    open: required.filter((c) => state[c.id] === 'open'),
  };
}

// Checks the boys marked done that Dad hasn't OK'd yet.
export function waitingChecks(checks) {
  return checks.filter((k) => !k.ok_at);
}

// Jobs from Dad (supabase/012_chores_v2.sql): one-off jobs with their own
// XP. 'open' until a boy taps Done, then 'done' until Dad OKs it ('ok').
export function jobState(job) {
  return !job.done_by ? 'open' : job.ok_at ? 'ok' : 'done';
}

// The jobs to show on one boy's tab: open ones he can do, and ones he did
// that are waiting or were OK'd today.
export function jobsFor(jobs, memberId, today) {
  return (jobs || []).filter((j) => j.member_ids.includes(memberId) && (
    !j.done_by || (j.done_by === memberId && (!j.ok_at || dayOf(j.ok_at) === today))
  )).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}

// A timestamp -> its day in Central time (the family's clock).
export function dayOf(ts) {
  return new Date(ts).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
}

// Jobs a boy marked done that Dad hasn't OK'd yet.
export const jobsWaiting = (jobs) => (jobs || []).filter((j) => j.done_by && !j.ok_at);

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
