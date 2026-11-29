-- Loy family organizer, slice 6: Training (replaces the old Loy Training Club
-- app, which saved only on one phone). Each boy logs runs, drills and a
-- "how I feel" check-in on his own tab; it's saved online here so it shows on
-- every phone. The drill library and practice plans are static text in the app.
-- Who sees what (same as the boys' items):
--   a boy sees and logs only his own; Dad and Mom see and log for every boy.
-- Not logged in family.changes and never sent as an alert (would be noisy).
-- Points come in a later slice and will be worked out from these rows.
-- Additive only, safe to run more than once.

create table if not exists family.training_log (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references family.members (id) on delete cascade,
  kind text not null check (kind in ('run', 'drill', 'checkin')),
  on_date date not null check (on_date between date '2026-01-01' and current_date + 1),
  -- Runs
  miles numeric(5, 2) check (miles > 0 and miles <= 30),
  minutes numeric(5, 1) check (minutes >= 1 and minutes <= 360),
  effort text check (effort in ('easy', 'moderate', 'hard')),
  -- Drills (id and name from the app's drill library)
  drill_id text check (length(drill_id) <= 40),
  drill_name text check (length(drill_name) <= 80),
  sport text check (length(sport) <= 30),
  -- Check-ins, 1 to 5
  energy smallint check (energy between 1 and 5),
  soreness smallint check (soreness between 1 and 5),
  notes text check (length(notes) <= 180),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  constraint training_kind_fields check (
    (kind = 'run' and miles is not null and minutes is not null)
    or (kind = 'drill' and drill_name is not null)
    or (kind = 'checkin' and energy is not null and soreness is not null)
  )
);
create index if not exists training_member_date_idx on family.training_log (member_id, on_date desc);

alter table family.training_log enable row level security;
revoke all on family.training_log from public, anon;
grant select, insert, update, delete on family.training_log to authenticated;

-- Only boys' rows, ever. Read and write: Dad any boy's, Mom any boy's, a boy his own.
drop policy if exists training_all on family.training_log;
create policy training_all on family.training_log for all to authenticated
  using (
    family.member_role(member_id) = 'kid'
    and (family.is_parent() or family.is_coparent() or member_id = family.my_member_id())
  )
  with check (
    family.member_role(member_id) = 'kid'
    and (family.is_parent() or family.is_coparent() or member_id = family.my_member_id())
  );

notify pgrst, 'reload schema';
