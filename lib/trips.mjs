// "Dad's away" trips (family.trips): which to show and how to word them.
import { addDays, daysBetween, fmt } from './dates.mjs';

// Trips to show today: from `lead` days before the start through the last day.
export function tripsToShow(trips, today, lead = 14) {
  return (trips || [])
    .filter((t) => t.ends_on >= today && addDays(t.starts_on, -lead) <= today)
    .sort((a, b) => (a.starts_on < b.starts_on ? -1 : a.starts_on > b.starts_on ? 1 : 0));
}

const day = (iso) => fmt(iso);

// "Away Sun, Dec 6 to Thu, Dec 10" before, "Away now, back Thu, Dec 10" during.
export function tripWhen(trip, today) {
  if (today < trip.starts_on) {
    const n = daysBetween(today, trip.starts_on);
    const soon = n === 1 ? ' (tomorrow)' : n <= 7 ? ` (in ${n} days)` : '';
    return `Away ${day(trip.starts_on)} to ${day(trip.ends_on)}${soon}`;
  }
  if (today === trip.ends_on) return `Flying home today, ${day(trip.ends_on)}`;
  return `Away now, back ${day(trip.ends_on)}`;
}

// One flight leg as two short lines for the card.
export function legLines(leg) {
  const head = [leg.on ? day(leg.on) : '', leg.flight].filter(Boolean).join(' · ');
  const route = `${leg.from} ${leg.leaves} → ${leg.to} ${leg.lands}`;
  return [head, route];
}
