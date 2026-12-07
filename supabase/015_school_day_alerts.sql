-- Loy family organizer, slice 11: chore alerts on school days only (Dec 6).
-- Bryant (Dec 6): "let's make Bryson pill notifications only to be in school
-- days". A chore's phone alert can now go out only on school days: Monday to
-- Friday, minus the days in family.no_school_days. The chore itself still
-- shows every day it's on the list; only the alert is skipped.
-- Additive, safe to run more than once.

alter table family.chores add column if not exists remind_school_days boolean not null default false;

-- Days with no school (breaks, holidays). Dad adds or removes them in Edit
-- chores. Everyone signed in can read them.
create table if not exists family.no_school_days (
  day date primary key,
  note text check (length(note) <= 60),
  created_at timestamptz not null default now()
);
alter table family.no_school_days enable row level security;
revoke all on family.no_school_days from public, anon;
grant select, insert, delete on family.no_school_days to authenticated;
drop policy if exists no_school_read on family.no_school_days;
create policy no_school_read on family.no_school_days for select to authenticated using (family.my_member_id() is not null);
drop policy if exists no_school_insert on family.no_school_days;
create policy no_school_insert on family.no_school_days for insert to authenticated with check (family.is_parent());
drop policy if exists no_school_delete on family.no_school_days;
create policy no_school_delete on family.no_school_days for delete to authenticated using (family.is_parent());

-- Christmas break, Dec 21, 2026 to Jan 4, 2027 (from the boys' school items).
insert into family.no_school_days (day, note)
select d::date, 'Christmas break' from generate_series(date '2026-12-21', date '2027-01-04', interval '1 day') d
on conflict (day) do nothing;

create or replace function family.school_day(d date) returns boolean
language sql stable security definer set search_path = '' as $$
  select extract(isodow from d) between 1 and 5
     and not exists (select 1 from family.no_school_days n where n.day = d)
$$;
grant execute on function family.school_day(date) to authenticated;

-- Same as slice 10, plus: a school-days-only alert is skipped on other days.
create or replace function family.chore_reminders_due()
returns table (chore_id uuid, member_id uuid, on_date date)
language sql stable security definer set search_path = '' as $$
  select c.id, w.kid, family.today()
  from family.chores c
  cross join lateral unnest(c.member_ids) as w(kid)
  where c.remind_at is not null
    and (not c.remind_school_days or family.school_day(family.today()))
    and (now() at time zone 'America/Chicago')::time - c.remind_at >= interval '0'
    and (now() at time zone 'America/Chicago')::time - c.remind_at < interval '1 hour'
    and family.chore_due(c, w.kid, family.today())
    and not exists (select 1 from family.chore_checks k
                    where k.chore_id = c.id and k.on_date = family.today()
                      and (k.member_id = w.kid or c.mode = 'first'))
    and not exists (select 1 from family.chore_reminders_sent r
                    where r.chore_id = c.id and r.member_id = w.kid and r.on_date = family.today())
$$;
revoke all on function family.chore_reminders_due() from public, anon, authenticated;

notify pgrst, 'reload schema';
