-- Loy family organizer, slice 11: run-day nudges for Bennett's half marathon
-- plan (Rock 'n' Roll Arizona Half, Sun Jan 17, 2027).
-- On each run day of his plan, Bennett's phone gets a nudge with that day's
-- run, unless he has already logged a run. Weekdays at 3:45 PM, weekends at
-- 9 AM (Central). The weekend long run is nudged Saturday, and again Sunday
-- only if no run was logged since Saturday. Nothing on race day, Christmas or
-- New Year's Day. Works at both houses: it goes to his phone if he turned
-- alerts on.
-- The rows below come from the app's plan (lib/half-plan.mjs); a test checks
-- they match. Only the family-reminders function reads this table.
-- Additive only, safe to run more than once.

create table if not exists family.run_nudges (
  member_id uuid not null references family.members (id) on delete cascade,
  on_date date not null,
  nudge_at time not null,
  run_from date not null,           -- a run logged from this day on counts
  body text not null check (length(body) <= 160),
  sent_at timestamptz,
  primary key (member_id, on_date)
);
alter table family.run_nudges enable row level security;
revoke all on family.run_nudges from public, anon, authenticated;

insert into family.run_nudges (member_id, on_date, nudge_at, run_from, body)
select m.id, v.on_date::date, v.nudge_at::time, v.run_from::date, v.body
from family.members m
cross join (values
  ('2026-11-30', '15:45', '2026-11-30', '🏃 Run day: 2 mi easy. Log it in the app when you''re done.'),
  ('2026-12-02', '15:45', '2026-12-02', '🏃 Run day: 2.5 mi easy + 4 strides. Log it in the app when you''re done.'),
  ('2026-12-04', '15:45', '2026-12-04', '🏃 Run day: 2 mi easy. Log it in the app when you''re done.'),
  ('2026-12-05', '09:00', '2026-12-05', '🛣️ Long run day: 4 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2026-12-06', '09:00', '2026-12-05', '🛣️ Your 4 mi long run is still to do. Log it in the app when you''re done.'),
  ('2026-12-07', '15:45', '2026-12-07', '🏃 Run day: 2.5 mi easy. Log it in the app when you''re done.'),
  ('2026-12-09', '15:45', '2026-12-09', '🏃 Run day: 3 mi easy + 4 strides. Log it in the app when you''re done.'),
  ('2026-12-11', '15:45', '2026-12-11', '🏃 Run day: 2 mi easy. Log it in the app when you''re done.'),
  ('2026-12-12', '09:00', '2026-12-12', '🛣️ Long run day: 5 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2026-12-13', '09:00', '2026-12-12', '🛣️ Your 5 mi long run is still to do. Log it in the app when you''re done.'),
  ('2026-12-14', '15:45', '2026-12-14', '🏃 Run day: 3 mi easy. Log it in the app when you''re done.'),
  ('2026-12-16', '15:45', '2026-12-16', '🏃 Run day: 3 mi steady. Log it in the app when you''re done.'),
  ('2026-12-18', '15:45', '2026-12-18', '🏃 Run day: 2 mi easy. Log it in the app when you''re done.'),
  ('2026-12-19', '09:00', '2026-12-19', '🛣️ Long run day: 6.5 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2026-12-20', '09:00', '2026-12-19', '🛣️ Your 6.5 mi long run is still to do. Log it in the app when you''re done.'),
  ('2026-12-21', '15:45', '2026-12-21', '🏃 Run day: 3 mi easy. Log it in the app when you''re done.'),
  ('2026-12-23', '15:45', '2026-12-23', '🏃 Run day: 3 mi easy + 6 strides. Log it in the app when you''re done.'),
  ('2026-12-26', '09:00', '2026-12-26', '🛣️ Long run day: 7.5 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2026-12-27', '09:00', '2026-12-26', '🛣️ Your 7.5 mi long run is still to do. Log it in the app when you''re done.'),
  ('2026-12-28', '15:45', '2026-12-28', '🏃 Run day: 3 mi easy. Log it in the app when you''re done.'),
  ('2026-12-30', '15:45', '2026-12-30', '🏃 Run day: 3.5 mi steady. Log it in the app when you''re done.'),
  ('2027-01-02', '09:00', '2027-01-02', '🛣️ Long run day: 9 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2027-01-03', '09:00', '2027-01-02', '🛣️ Your 9 mi long run is still to do. Log it in the app when you''re done.'),
  ('2027-01-04', '15:45', '2027-01-04', '🏃 Run day: 3 mi easy. Log it in the app when you''re done.'),
  ('2027-01-06', '15:45', '2027-01-06', '🏃 Run day: 3 mi steady. Log it in the app when you''re done.'),
  ('2027-01-08', '15:45', '2027-01-08', '🏃 Run day: 2 mi easy. Log it in the app when you''re done.'),
  ('2027-01-09', '09:00', '2027-01-09', '🛣️ Long run day: 6 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2027-01-10', '09:00', '2027-01-09', '🛣️ Your 6 mi long run is still to do. Log it in the app when you''re done.'),
  ('2027-01-11', '15:45', '2027-01-11', '🏃 Run day: 2.5 mi easy + 4 strides. Log it in the app when you''re done.'),
  ('2027-01-13', '15:45', '2027-01-13', '🏃 Run day: 2 mi easy. Log it in the app when you''re done.'),
  ('2027-01-16', '09:00', '2027-01-16', '🪶 Shakeout: 1.5 mi very easy before race day. Log it in the app when you''re done.')
) as v (on_date, nudge_at, run_from, body)
where m.slug = 'bennett'
on conflict (member_id, on_date) do update
  set nudge_at = excluded.nudge_at, run_from = excluded.run_from, body = excluded.body;

-- Due now: today's nudge, its time has come (up to an hour late), not sent,
-- and no run logged since run_from.
create or replace function family.run_nudges_due()
returns table (member_id uuid, on_date date)
language sql stable security definer set search_path = '' as $$
  select n.member_id, n.on_date
  from family.run_nudges n
  where n.on_date = family.today()
    and n.sent_at is null
    and (now() at time zone 'America/Chicago')::time - n.nudge_at >= interval '0'
    and (now() at time zone 'America/Chicago')::time - n.nudge_at < interval '1 hour'
    and not exists (select 1 from family.training_log t
                    where t.member_id = n.member_id and t.kind = 'run'
                      and t.on_date between n.run_from and n.on_date)
$$;

-- For the family-reminders function only: takes the nudges that are due,
-- marks them sent, and returns who gets what.
create or replace function family.claim_run_nudges()
returns table (kid_id uuid, body text)
language sql volatile security definer set search_path = '' as $$
  update family.run_nudges n set sent_at = now()
  from family.run_nudges_due() d
  where n.member_id = d.member_id and n.on_date = d.on_date and n.sent_at is null
  returning n.member_id, n.body
$$;
revoke all on function family.run_nudges_due() from public, anon, authenticated;
revoke all on function family.claim_run_nudges() from public, anon, authenticated;
grant execute on function family.claim_run_nudges() to service_role;

-- The 5-minute check also looks for run nudges. Same job as before, one more
-- reason to call.
select cron.schedule('family-chore-reminders', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://akekyogbydbxbjaiqjws.supabase.co/functions/v1/family-reminders',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  ) where exists (select 1 from family.chore_reminders_due())
     or exists (select 1 from family.jobs j where j.pushed_at is null and j.done_by is null and j.created_at > now() - interval '1 hour')
     or exists (select 1 from family.run_nudges_due())
$job$);

notify pgrst, 'reload schema';
