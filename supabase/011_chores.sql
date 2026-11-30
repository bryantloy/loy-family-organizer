-- Loy family organizer, slice 9: chores on Dad's days.
-- Dad sets each chore: what it is, which days, morning / after school /
-- evening / anytime, which boys, and how much XP. A chore is either done by
-- each boy listed ("each") or one boy per day, taking turns ("rotate").
-- Each chore says which house it's for (houses). For now every chore is
-- Dad's house only; Dad can tick "Mom's house too" on a chore later if Mom
-- wants the same list. A morning chore counts at the house they slept at the
-- night before, any other chore at the house they sleep at that night.
-- The boy taps Done, and the parent of that house taps OK, and the XP goes
-- in. When a parent taps a chore himself or herself it's done and OK'd in one go.
-- Who sees what: a boy sees his own chores and ticks; Dad and Mom see all.
-- Only Dad changes the chore list. Dad can OK any chore; Mom only chores on
-- her house's days.
-- Not logged in family.changes and never sent as an alert.
-- Additive only, safe to run more than once.

-- 1. The chores.
create table if not exists family.chores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  emoji text not null default '✅' check (length(emoji) <= 8),
  note text check (length(note) <= 80),
  xp int not null default 5 check (xp between 1 and 100),
  days int[] not null default '{0,1,2,3,4,5,6}',          -- 0 = Sunday ... 6 = Saturday
  part text not null default 'evening' check (part in ('morning', 'afternoon', 'evening', 'anytime')),
  member_ids uuid[] not null check (cardinality(member_ids) between 1 and 6),
  mode text not null default 'each' check (mode in ('each', 'rotate')),
  turn_offset int not null default 0,
  as_needed boolean not null default false,
  remind_at time,                                          -- phone alert time, or none
  houses text[] not null default '{dad}' check (cardinality(houses) between 1 and 2 and houses <@ array['dad', 'mom']),
  active boolean not null default true,
  sort int not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table family.chores enable row level security;
revoke all on family.chores from public, anon;
grant select, insert, update on family.chores to authenticated;
drop policy if exists chores_read on family.chores;
create policy chores_read on family.chores for select to authenticated
  using (family.is_parent() or family.is_coparent() or family.my_member_id() = any (member_ids));
drop policy if exists chores_insert on family.chores;
create policy chores_insert on family.chores for insert to authenticated
  with check (family.is_parent());
drop policy if exists chores_update on family.chores;
create policy chores_update on family.chores for update to authenticated
  using (family.is_parent()) with check (family.is_parent());

-- 2. Whose turn a "rotate" chore is on a day: the boys take turns in the
-- order listed, one day each, counted from Mon Nov 30, 2026.
create or replace function family.chore_turn(c family.chores, d date) returns uuid
language sql immutable set search_path = '' as $$
  select c.member_ids[1 + ((((d - date '2026-11-30') + c.turn_offset) % cardinality(c.member_ids)) + cardinality(c.member_ids)) % cardinality(c.member_ids)]
$$;

-- Which house a chore belongs to that day: where they slept the night before
-- for a morning chore, where they sleep that night for any other.
create or replace function family.chore_house(c family.chores, d date) returns text
language sql stable security definer set search_path = '' as $$
  select family.house_on(case when c.part = 'morning' then d - 1 else d end)
$$;

-- Is this chore on this boy's list that day?
create or replace function family.chore_due(c family.chores, p_member uuid, d date) returns boolean
language sql stable security definer set search_path = '' as $$
  select c.active
     and extract(dow from d)::int = any (c.days)
     and p_member = any (c.member_ids)
     and (c.mode = 'each' or family.chore_turn(c, d) = p_member)
     and coalesce(family.chore_house(c, d) = any (c.houses), false)
$$;
revoke all on function family.chore_house(family.chores, date) from public, anon;
grant execute on function family.chore_house(family.chores, date) to authenticated;
revoke all on function family.chore_due(family.chores, uuid, date) from public, anon;
grant execute on function family.chore_turn(family.chores, date) to authenticated;
grant execute on function family.chore_due(family.chores, uuid, date) to authenticated;

-- 3. Ticks: one row per chore per boy per day. Read through RLS; changed
-- only through the functions below. xp is filled in when Dad OKs it, so
-- changing a chore's XP later doesn't change what was already earned.
create table if not exists family.chore_checks (
  id uuid primary key default gen_random_uuid(),
  chore_id uuid not null references family.chores (id) on delete cascade,
  member_id uuid not null references family.members (id) on delete cascade,
  on_date date not null,
  done_at timestamptz not null default now(),
  done_by uuid,
  ok_at timestamptz,
  ok_by uuid,
  xp int,
  unique (chore_id, member_id, on_date)
);
create index if not exists chore_checks_member_idx on family.chore_checks (member_id, on_date desc);
alter table family.chore_checks enable row level security;
revoke all on family.chore_checks from public, anon;
grant select on family.chore_checks to authenticated;
drop policy if exists chore_checks_read on family.chore_checks;
create policy chore_checks_read on family.chore_checks for select to authenticated
  using (
    family.member_role(member_id) = 'kid'
    and (family.is_parent() or family.is_coparent() or member_id = family.my_member_id())
  );

-- A boy marks his chore done (today or yesterday), or takes it back before
-- it's OK'd. Dad (any day) or Mom (her house's days) can mark any boy's
-- chore from the last week; when a parent does, it's OK'd straight away.
create or replace function family.chore_done(p_chore uuid, p_member uuid, p_date date, p_done boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := family.my_member_id();
  dad boolean;
  c family.chores;
begin
  select * into c from family.chores where id = p_chore;
  if not found then raise exception 'That chore isn''t on the list any more.'; end if;
  -- "dad" here means a parent who can OK this chore that day.
  dad := family.is_parent() or (family.is_coparent() and family.chore_house(c, p_date) = 'mom');
  if family.member_role(p_member) <> 'kid' or not (dad or p_member = me) then
    raise exception 'That isn''t your chore.';
  end if;
  if p_date is null or p_date > family.today() or p_date < family.today() - (case when dad then 7 else 1 end) then
    raise exception 'That day is too far back to change.';
  end if;
  if not family.chore_due(c, p_member, p_date) then raise exception 'That chore isn''t on the list that day.'; end if;
  if p_done then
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

-- A parent OKs chores the boys marked done: Dad any of them, Mom those on
-- her house's days. Returns how many were OK'd.
create or replace function family.chore_ok(p_ids uuid[]) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
begin
  if not (family.is_parent() or family.is_coparent()) then raise exception 'Only Dad or Mom can OK chores.'; end if;
  update family.chore_checks k
  set ok_at = now(), ok_by = family.my_member_id(), xp = c.xp
  from family.chores c
  where k.chore_id = c.id and k.id = any (p_ids) and k.ok_at is null
    and (family.is_parent() or family.chore_house(c, k.on_date) = 'mom');
  get diagnostics n = row_count;
  return n;
end
$$;

revoke all on function family.chore_done(uuid, uuid, date, boolean) from public, anon;
revoke all on function family.chore_ok(uuid[]) from public, anon;
grant execute on function family.chore_done(uuid, uuid, date, boolean) to authenticated;
grant execute on function family.chore_ok(uuid[]) to authenticated;

-- 4. Each boy's bank now counts chore XP too (a new "chores" column).
-- Same as slice 8 otherwise.
drop function if exists family.my_points();
create function family.my_points()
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

-- 5. Bryant's chore list (Nov 30). Only added if there are no chores yet, so
-- running this again adds nothing. Change any of it in the app.
-- days: 0 = Sun ... 6 = Sat. School nights are Sun to Thu.
-- who is the list of boys; for "rotate" they take turns in that order.
insert into family.chores (name, emoji, note, xp, days, part, member_ids, mode, turn_offset, as_needed, sort)
select v.name, v.emoji, v.note, v.xp, v.days::int[], v.part,
       array(select m.id from unnest(v.who::text[]) with ordinality as w(slug, n)
             join family.members m on m.slug = w.slug and m.role = 'kid' order by w.n),
       v.mode, v.turn_offset, v.as_needed, v.sort
from (values
  ('Deodorant',                         '🧴', null,                                   5, '{0,1,2,3,4,5,6}', 'morning',   '{bryson,bennett}',        'each',   0, false, 1),
  ('Unload the dishwasher',             '🥣', null,                                  10, '{0,1,2,3,4,5,6}', 'morning',   '{bryson,bennett}',        'rotate', 0, false, 2),
  ('Bring the trash cans in',           '🏠', 'Back from the curb after pickup',      10, '{2,5}',           'afternoon', '{bryson,bennett}',        'rotate', 1, false, 3),
  ('Chlorine in the pool',              '🏊', null,                                  10, '{3,6}',           'afternoon', '{bryson,bennett}',        'rotate', 0, false, 4),
  ('Let the dogs out',                  '🐕', 'If you get home before Dad. Clean up any messes', 10, '{1,2,3,4,5}', 'afternoon', '{bryson,bennett}',  'rotate', 1, false, 5),
  ('Feed the dogs',                     '🦴', 'Two scoops of food, and fill the water bowl', 10, '{0,1,2,3,4,5,6}', 'evening', '{bryson,bennett,brooks}', 'rotate', 0, false, 6),
  ('Set the table for dinner',          '🍽️', null,                                  10, '{0,1,2,3,4,5,6}', 'evening',   '{bryson,bennett,brooks}', 'rotate', 0, false, 7),
  ('Clear the table after dinner',      '🧽', null,                                  10, '{0,1,2,3,4,5,6}', 'evening',   '{bryson,bennett,brooks}', 'rotate', 1, false, 8),
  ('Dishes in the dishwasher',          '🫧', null,                                  10, '{0,1,2,3,4,5,6}', 'evening',   '{bryson,bennett,brooks}', 'rotate', 2, false, 9),
  ('Trash cans to the curb',            '🗑️', 'Pickup is the next morning',          10, '{1,4}',           'evening',   '{bryson,bennett}',        'rotate', 0, false, 10),
  ('Pack lunch and backpack',           '🎒', 'Ready for tomorrow',                  10, '{0,1,2,3,4}',     'evening',   '{bryson,bennett,brooks}', 'each',   0, false, 11),
  ('Lay out tomorrow''s clothes',       '👕', null,                                   5, '{0,1,2,3,4}',     'evening',   '{bryson,bennett,brooks}', 'each',   0, false, 12),
  ('Clothes in the basket, not the floor', '🧺', null,                                5, '{0,1,2,3,4,5,6}', 'evening',   '{bryson,bennett,brooks}', 'each',   0, false, 13),
  ('Take out the kitchen trash',        '🚮', 'When it''s full',                     10, '{0,1,2,3,4,5,6}', 'anytime',   '{bryson,bennett}',        'rotate', 1, true,  14),
  ('Put away your clean laundry',       '👖', null,                                  10, '{0,1,2,3,4,5,6}', 'anytime',   '{bryson,bennett,brooks}', 'each',   0, true,  15),
  ('Help put away groceries',           '🛒', null,                                   5, '{0,1,2,3,4,5,6}', 'anytime',   '{bryson,bennett,brooks}', 'each',   0, true,  16)
) as v (name, emoji, note, xp, days, part, who, mode, turn_offset, as_needed, sort)
where not exists (select 1 from family.chores);

-- 6. Reminders. A chore can have a reminder time (remind_at, Central time).
-- At that time the boy's phone gets an alert, if he turned alerts on and
-- hasn't tapped Done yet. Only on days the chore is on his list, once a day,
-- and never more than an hour late. The boys can now turn alerts on too;
-- they only ever get these reminders (change and talk alerts stay Dad and
-- Mom only). A job checks every 5 minutes and calls the family-reminders
-- function only when a reminder is due.
alter table family.chores add column if not exists remind_at time;

create table if not exists family.chore_reminders_sent (
  chore_id uuid not null references family.chores (id) on delete cascade,
  member_id uuid not null references family.members (id) on delete cascade,
  on_date date not null,
  sent_at timestamptz not null default now(),
  primary key (chore_id, member_id, on_date)
);
alter table family.chore_reminders_sent enable row level security;
revoke all on family.chore_reminders_sent from public, anon, authenticated;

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
                    where k.chore_id = c.id and k.member_id = w.kid and k.on_date = family.today())
    and not exists (select 1 from family.chore_reminders_sent r
                    where r.chore_id = c.id and r.member_id = w.kid and r.on_date = family.today())
$$;

-- For the family-reminders function only: takes the reminders that are due,
-- marks them sent, and returns who gets which one.
create or replace function family.claim_chore_reminders()
returns table (kid_id uuid, chore_name text, chore_emoji text)
language sql volatile security definer set search_path = '' as $$
  with due as (select * from family.chore_reminders_due()),
  ins as (
    insert into family.chore_reminders_sent (chore_id, member_id, on_date)
    select d.chore_id, d.member_id, d.on_date from due d
    on conflict do nothing
    returning chore_reminders_sent.chore_id, chore_reminders_sent.member_id
  )
  select i.member_id, c.name, c.emoji from ins i join family.chores c on c.id = i.chore_id
$$;
revoke all on function family.chore_reminders_due() from public, anon, authenticated;
revoke all on function family.claim_chore_reminders() from public, anon, authenticated;
grant execute on function family.claim_chore_reminders() to service_role;

-- Any signed-in family member can now save this phone for alerts (before,
-- only Dad and Mom). Who gets which alert is decided when it's sent.
create or replace function family.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if family.my_member_id() is null then return; end if;
  insert into family.push_subscriptions (endpoint, member_id, p256dh, auth)
  values (p_endpoint, family.my_member_id(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set member_id = excluded.member_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
end
$$;

-- The 5-minute check. Turns on Supabase's scheduler (pg_cron) and web
-- calls (pg_net) if they aren't on yet. Running this again just updates
-- the same job.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
select cron.schedule('family-chore-reminders', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://akekyogbydbxbjaiqjws.supabase.co/functions/v1/family-reminders',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  ) where exists (select 1 from family.chore_reminders_due())
$job$);

notify pgrst, 'reload schema';
