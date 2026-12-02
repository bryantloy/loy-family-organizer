-- Loy family organizer, slice 10: chores, round two (Dec 1).
-- 1. A third way to share a chore, "first": it shows for every boy listed,
--    the first one to tap Done gets it, and it clears for the others.
--    Bring the trash cans in and Trash cans to the curb switch to it
--    (Bryant: "Throw in both instead of just ones maybe so they both see and
--    hopefully one does").
-- 2. Clean up any dog messes: anytime, if needed, Bryson and Bennett, 20 XP.
-- 3. Jobs from Dad: a one-off job Dad posts with its XP and which boys can do
--    it. It shows on their tabs right away (with a phone alert to boys who
--    turned alerts on), the first boy to tap Done gets it, and Dad OKs it for
--    the XP. Open jobs stay until done or Dad takes them down.
-- Additive, safe to run more than once.

-- 1. "first" chores.
do $$
declare r record;
begin
  for r in
    select conname from pg_constraint
    where conrelid = 'family.chores'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%mode%' and pg_get_constraintdef(oid) not like '%first%'
  loop
    execute format('alter table family.chores drop constraint %I', r.conname);
  end loop;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'family.chores'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%first%'
  ) then
    alter table family.chores add constraint chores_mode_check check (mode in ('each', 'rotate', 'first'));
  end if;
end
$$;

create or replace function family.chore_due(c family.chores, p_member uuid, d date) returns boolean
language sql stable security definer set search_path = '' as $$
  select c.active
     and extract(dow from d)::int = any (c.days)
     and p_member = any (c.member_ids)
     and (c.mode in ('each', 'first') or family.chore_turn(c, d) = p_member)
     and coalesce(family.chore_house(c, d) = any (c.houses), false)
$$;

-- Same as slice 9, plus: a "first" chore someone else already did that day
-- can't be ticked again.
create or replace function family.chore_done(p_chore uuid, p_member uuid, p_date date, p_done boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := family.my_member_id();
  dad boolean;
  c family.chores;
  other text;
begin
  select * into c from family.chores where id = p_chore;
  if not found then raise exception 'That chore isn''t on the list any more.'; end if;
  dad := family.is_parent() or (family.is_coparent() and family.chore_house(c, p_date) = 'mom');
  if family.member_role(p_member) <> 'kid' or not (dad or p_member = me) then
    raise exception 'That isn''t your chore.';
  end if;
  if p_date is null or p_date > family.today() or p_date < family.today() - (case when dad then 7 else 1 end) then
    raise exception 'That day is too far back to change.';
  end if;
  if not family.chore_due(c, p_member, p_date) then raise exception 'That chore isn''t on the list that day.'; end if;
  if p_done then
    if c.mode = 'first' then
      perform pg_advisory_xact_lock(hashtext(c.id::text || p_date::text));
      select m.name into other from family.chore_checks k join family.members m on m.id = k.member_id
      where k.chore_id = c.id and k.on_date = p_date and k.member_id <> p_member limit 1;
      if other is not null then raise exception '% already did that one.', other; end if;
    end if;
    insert into family.chore_checks (chore_id, member_id, on_date, done_by, ok_at, ok_by, xp)
    values (c.id, p_member, p_date, me,
            case when dad then now() end, case when dad then me end, case when dad then c.xp end)
    on conflict (chore_id, member_id, on_date) do nothing;
  else
    if not dad and exists (
      select 1 from family.chore_checks k
      where k.chore_id = c.id and k.member_id = p_member and k.on_date = p_date and k.ok_at is not null
    ) then
      raise exception 'That one was already OK''d.';
    end if;
    delete from family.chore_checks where chore_id = c.id and member_id = p_member and on_date = p_date;
  end if;
end
$$;

-- A boy can see who did a "first" chore he's on, so it clears for him.
drop policy if exists chore_checks_read_first on family.chore_checks;
create policy chore_checks_read_first on family.chore_checks for select to authenticated
  using (exists (
    select 1 from family.chores c
    where c.id = chore_id and c.mode = 'first' and family.my_member_id() = any (c.member_ids)
  ));

-- Reminders skip a "first" chore once anyone did it.
create or replace function family.chore_reminders_due()
returns table (chore_id uuid, member_id uuid, on_date date)
language sql stable security definer set search_path = '' as $$
  select c.id, w.kid, family.today()
  from family.chores c
  cross join lateral unnest(c.member_ids) as w(kid)
  where c.remind_at is not null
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

-- 2. The trash cans go to whoever's first, and the dog-mess chore.
update family.chores set mode = 'first'
where name in ('Bring the trash cans in', 'Trash cans to the curb') and mode = 'rotate';

insert into family.chores (name, emoji, note, xp, days, part, member_ids, mode, as_needed, sort)
select 'Clean up any dog messes', '💩', 'Pick it up and clean the spot', 20, '{0,1,2,3,4,5,6}', 'anytime',
       array(select m.id from family.members m where m.slug in ('bryson', 'bennett') and m.role = 'kid' order by m.sort),
       'each', true, coalesce((select max(sort) from family.chores), 0) + 1
where not exists (select 1 from family.chores where name = 'Clean up any dog messes');

-- 3. Jobs from Dad.
create table if not exists family.jobs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  emoji text not null default '⭐' check (length(emoji) <= 8),
  note text check (length(note) <= 160),
  xp int not null default 20 check (xp between 1 and 200),
  member_ids uuid[] not null check (cardinality(member_ids) between 1 and 6),
  created_by uuid default family.my_member_id(),
  created_at timestamptz not null default now(),
  done_by uuid references family.members (id) on delete set null,
  done_at timestamptz,
  ok_by uuid,
  ok_at timestamptz,
  xp_earned int,
  pushed_at timestamptz
);
create index if not exists jobs_open_idx on family.jobs (created_at desc) where ok_at is null;
alter table family.jobs enable row level security;
revoke all on family.jobs from public, anon;
grant select, insert on family.jobs to authenticated;
drop policy if exists jobs_read on family.jobs;
create policy jobs_read on family.jobs for select to authenticated
  using (family.is_parent() or family.is_coparent() or family.my_member_id() = any (member_ids));
drop policy if exists jobs_insert on family.jobs;
create policy jobs_insert on family.jobs for insert to authenticated
  with check (
    family.is_parent() and done_by is null and done_at is null and ok_at is null and xp_earned is null and pushed_at is null
    and member_ids <@ array(select m.id from family.members m where m.role = 'kid')
  );

-- A boy taps Done (the first one listed to do it gets it), or takes it back
-- before Dad OKs it. When Dad taps it for a boy, it's OK'd at once.
create or replace function family.job_done(p_job uuid, p_member uuid, p_done boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := family.my_member_id();
  dad boolean := family.is_parent();
  j family.jobs;
begin
  select * into j from family.jobs where id = p_job for update;
  if not found then raise exception 'That job isn''t there any more.'; end if;
  if not (p_member = any (j.member_ids)) or not (dad or p_member = me) then raise exception 'That isn''t your job.'; end if;
  if j.ok_at is not null and not dad then raise exception 'That one was already OK''d.'; end if;
  if p_done then
    if j.done_by is not null and j.done_by <> p_member then
      raise exception '% already did that one.', (select name from family.members where id = j.done_by);
    end if;
    update family.jobs set done_by = p_member, done_at = coalesce(j.done_at, now()),
      ok_at = case when dad then coalesce(j.ok_at, now()) end,
      ok_by = case when dad then coalesce(j.ok_by, me) end,
      xp_earned = case when dad then j.xp end
    where id = j.id;
  elsif j.done_by = p_member then
    update family.jobs set done_by = null, done_at = null, ok_at = null, ok_by = null, xp_earned = null where id = j.id;
  end if;
end
$$;

-- Dad OKs jobs the boys marked done. Returns how many.
create or replace function family.job_ok(p_ids uuid[]) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare n int;
begin
  if not family.is_parent() then raise exception 'Only Dad can OK jobs.'; end if;
  update family.jobs set ok_at = now(), ok_by = family.my_member_id(), xp_earned = xp
  where id = any (p_ids) and done_by is not null and ok_at is null;
  get diagnostics n = row_count;
  return n;
end
$$;

-- Dad takes a job down. One that was already OK'd stays, so its XP stays.
create or replace function family.job_remove(p_job uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from family.jobs where id = p_job and ok_at is null and family.is_parent()
$$;

-- For the family-reminders function only: new jobs not alerted yet (last
-- hour), with the boys to tell.
create or replace function family.claim_job_alerts()
returns table (job_name text, job_emoji text, job_xp int, kid_ids uuid[])
language sql volatile security definer set search_path = '' as $$
  update family.jobs j set pushed_at = now()
  where j.pushed_at is null and j.done_by is null and j.created_at > now() - interval '1 hour'
  returning j.name, j.emoji, j.xp, j.member_ids
$$;

revoke all on function family.job_done(uuid, uuid, boolean) from public, anon;
revoke all on function family.job_ok(uuid[]) from public, anon;
revoke all on function family.job_remove(uuid) from public, anon;
revoke all on function family.claim_job_alerts() from public, anon, authenticated;
grant execute on function family.job_done(uuid, uuid, boolean) to authenticated;
grant execute on function family.job_ok(uuid[]) to authenticated;
grant execute on function family.job_remove(uuid) to authenticated;
grant execute on function family.claim_job_alerts() to service_role;

-- 4. Each boy's bank: job XP counts in the "chores" column. Same as slice 9
-- otherwise.
create or replace function family.my_points()
returns table (member_id uuid, training int, bonus int, packing int, chores int, spent int, held int, available int, this_week int)
language sql stable security definer set search_path = '' as $$
  with kids as (
    select m.id from family.members m
    where m.role = 'kid'
      and (family.is_parent() or family.is_coparent() or m.id = family.my_member_id())
  ),
  days as (
    select t.member_id, t.on_date,
           least(2, count(*) filter (where t.kind = 'drill')) * 20
         + least(1, count(*) filter (where t.kind = 'run')) * 30 as pts
    from family.training_log t
    where t.member_id in (select id from kids)
    group by t.member_id, t.on_date
  ),
  packed as (
    select c.member_id, (c.verified_at at time zone 'America/Chicago')::date as on_date
    from family.packing_checks c
    where c.verified_at is not null and c.member_id in (select id from kids)
  ),
  chored as (
    select k.member_id, k.on_date, k.xp
    from family.chore_checks k
    where k.ok_at is not null and k.member_id in (select id from kids)
    union all
    select j.done_by, (j.done_at at time zone 'America/Chicago')::date, j.xp_earned
    from family.jobs j
    where j.ok_at is not null and j.done_by in (select id from kids)
  ),
  monday as (select family.today() - (extract(isodow from family.today())::int - 1) as d),
  bank as (
    select k.id,
      coalesce((select sum(d.pts) from days d where d.member_id = k.id), 0)::int as training,
      coalesce((select sum(b.points) from family.point_bonuses b where b.member_id = k.id), 0)::int as bonus,
      ((select count(*) from packed p where p.member_id = k.id) * family.packing_xp())::int as packing,
      coalesce((select sum(c.xp) from chored c where c.member_id = k.id), 0)::int as chores,
      coalesce((select sum(r.cost) from family.reward_requests r where r.member_id = k.id and r.status = 'approved'), 0)::int as spent,
      coalesce((select sum(r.cost) from family.reward_requests r where r.member_id = k.id and r.status = 'pending'), 0)::int as held,
      (coalesce((select sum(d.pts) from days d, monday w where d.member_id = k.id and d.on_date >= w.d), 0)
       + coalesce((select sum(b.points) from family.point_bonuses b, monday w where b.member_id = k.id and b.on_date >= w.d), 0)
       + (select count(*) from packed p, monday w where p.member_id = k.id and p.on_date >= w.d) * family.packing_xp()
       + coalesce((select sum(c.xp) from chored c, monday w where c.member_id = k.id and c.on_date >= w.d), 0))::int as this_week
    from kids k
  )
  select id, training, bonus, packing, chores, spent, held, greatest(0, training + bonus + packing + chores - spent - held), this_week from bank
$$;
revoke all on function family.my_points() from public, anon;
grant execute on function family.my_points() to authenticated;

-- 5. The 5-minute check also looks for new jobs to alert.
select cron.schedule('family-chore-reminders', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://akekyogbydbxbjaiqjws.supabase.co/functions/v1/family-reminders',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  ) where exists (select 1 from family.chore_reminders_due())
     or exists (select 1 from family.jobs j where j.pushed_at is null and j.done_by is null and j.created_at > now() - interval '1 hour')
$job$);

notify pgrst, 'reload schema';
