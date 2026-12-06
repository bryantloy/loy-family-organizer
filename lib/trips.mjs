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

// "8:10 AM ET" -> "07:10" (the app's calendar runs on Central time).
const ZONE_FROM_CT = { ET: -60, EST: -60, EDT: -60, CT: 0, CST: 0, CDT: 0, MT: 60, MST: 60, MDT: 60, PT: 120, PST: 120, PDT: 120 };
export function centralTime(text) {
  const m = /(\d{1,2}):(\d{2})\s*(AM|PM)\s*([A-Z]{2,3})?/i.exec(text || '');
  if (!m) return null;
  let h = Number(m[1]) % 12 + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  let mins = h * 60 + Number(m[2]) + (ZONE_FROM_CT[(m[4] || 'CT').toUpperCase()] ?? 0);
  mins = Math.min(Math.max(mins, 0), 24 * 60 - 1);
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

// Read-only calendar entries for each trip day: one per flight on flight days,
// and the trip's name on the days in between. Same shape as team entries.
export function tripEntries(trips) {
  const out = [];
  for (const t of trips || []) {
    const legs = Array.isArray(t.legs) ? t.legs : [];
    const flightDays = new Set(legs.map((l) => l.on).filter(Boolean));
    legs.forEach((l, i) => {
      if (!l.on) return;
      out.push({
        id: `trip-${t.id}-leg-${i}`, team: true, kind: 'trip', done: false,
        member_ids: [t.member_id], due_on: l.on, due_time: centralTime(l.leaves),
        title: `Flight to ${l.to}`,
        detail: [l.flight, `leaves ${l.from} ${l.leaves}, lands ${l.lands}`].filter(Boolean).join(' · '),
      });
    });
    for (let d = t.starts_on; d <= t.ends_on; d = addDays(d, 1)) {
      if (flightDays.has(d)) continue;
      out.push({ id: `trip-${t.id}-${d}`, team: true, kind: 'trip', done: false, member_ids: [t.member_id], due_on: d, due_time: null, title: t.title, detail: '' });
    }
  }
  return out;
}
