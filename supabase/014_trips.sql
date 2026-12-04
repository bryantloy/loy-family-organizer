-- Loy family organizer, slice 12: "Dad's away" trips (Dec 4).
-- Bryant (Dec 4): "Make the flight details available to everyone in family
-- even ex wife she is helping facilitate kids taking dogs out a couple times
-- for me."
-- One row per trip, shown as a card on the Family tab (and each boy's tab)
-- from two weeks before it starts until the day it ends. Everyone on the
-- family list can read it, Mom and the boys included. Only Dad changes it.
-- Flights are plain text legs; no confirmation codes or hotel details.
-- Additive, safe to run more than once.

create table if not exists family.trips (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references family.members (id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  -- [{ "on": "2026-12-06", "flight": "Delta 3067", "from": "Pensacola",
  --    "leaves": "8:00 AM CT", "to": "Atlanta", "lands": "10:18 AM ET" }]
  legs jsonb not null default '[]'::jsonb check (jsonb_typeof(legs) = 'array'),
  note text check (note is null or length(note) <= 300),
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on family.trips to authenticated;
alter table family.trips enable row level security;

drop policy if exists trips_read on family.trips;
create policy trips_read on family.trips for select to authenticated
  using (family.my_member_id() is not null);
drop policy if exists trips_write on family.trips;
create policy trips_write on family.trips for all to authenticated
  using (family.is_parent()) with check (family.is_parent());

-- Dad's Atlanta work trip, Sun Dec 6 to Thu Dec 10, 2026.
insert into family.trips (member_id, title, starts_on, ends_on, legs)
select m.id, 'Atlanta work trip', date '2026-12-06', date '2026-12-10',
  '[{"on":"2026-12-06","flight":"Delta 3067","from":"Pensacola","leaves":"8:00 AM CT","to":"Atlanta","lands":"10:18 AM ET"},
    {"on":"2026-12-10","flight":"Delta 3103","from":"Atlanta","leaves":"8:10 AM ET","to":"Pensacola","lands":"8:29 AM CT"}]'::jsonb
from family.members m
where m.role = 'parent'
  and not exists (
    select 1 from family.trips t
    where t.member_id = m.id and t.starts_on = date '2026-12-06' and t.title = 'Atlanta work trip'
  );

-- Check: one row, two flights.
select title, starts_on, ends_on, jsonb_array_length(legs) as flights from family.trips order by starts_on;
