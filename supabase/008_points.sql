-- Loy family organizer, slice 7: points and rewards.
-- Each boy has one points bank. Points are worked out, never typed in:
--   training: per day, up to 2 drills x 20 and 1 run x 30 (same as the old app)
--   bonuses:  Dad gives them (a good test, a big help), or takes some back
-- A boy spends them on a reward (pick dinner, movie night, the Saturday
-- activity) for one of Dad's nights. He asks, the points are held, Dad
-- approves or declines. On approve it goes on the boy's list for that day.
-- Who sees what: a boy sees his own; Dad and Mom see every boy's.
-- Only Dad approves, gives bonuses and changes prices.
-- Reward items on the calendar aren't sent to Mom as alerts (Dad's nights).
-- Additive only, safe to run more than once.

-- 1. Whose house a night is, same rule as the app: an override for that
-- night, or the alternating weeks from the anchor date.
create or replace function family.house_on(d date) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select o.house from family.custody_overrides o where o.night = d),
    (select case when (((floor((d - p.anchor_date) / 7.0))::int % 2) + 2) % 2 = 0
                 then p.anchor_house
                 else case p.anchor_house when 'dad' then 'mom' else 'dad' end end
       from family.custody_pattern p where p.id = 1)
  )
$$;
revoke all on function family.house_on(date) from public, anon;
grant execute on function family.house_on(date) to authenticated;

create or replace function family.today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Chicago')::date
$$;
grant execute on function family.today() to authenticated;

-- 2. Rewards and their prices. Dad can change a price or turn one off.
create table if not exists family.rewards (
  id text primary key check (id ~ '^[a-z0-9-]{2,30}$'),
  name text not null check (length(name) between 1 and 60),
  emoji text not null default '🎁' check (length(emoji) <= 8),
  cost int not null check (cost between 1 and 5000),
  pick text not null default 'dad_night' check (pick in ('dad_night', 'dad_saturday', 'none')),
  active boolean not null default true,
  sort int not null default 0
);
alter table family.rewards enable row level security;
revoke all on family.rewards from public, anon;
grant select, update on family.rewards to authenticated;
drop policy if exists rewards_read on family.rewards;
create policy rewards_read on family.rewards for select to authenticated
  using (family.my_member_id() is not null);
drop policy if exists rewards_write on family.rewards;
create policy rewards_write on family.rewards for update to authenticated
  using (family.is_parent()) with check (family.is_parent());

insert into family.rewards (id, name, emoji, cost, pick, sort) values
  ('dinner',   'Pick dinner',            '🍕', 80,  'dad_night',    1),
  ('movie',    'Pick movie night',       '🎬', 120, 'dad_night',    2),
  ('saturday', 'Pick the Saturday activity', '🎟️', 200, 'dad_saturday', 3)
on conflict (id) do nothing;

-- 3. Bonuses from Dad (or a correction, as a negative number).
create table if not exists family.point_bonuses (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references family.members (id) on delete cascade,
  points int not null check (points between -500 and 500 and points <> 0),
  reason text not null check (length(reason) between 1 and 80),
  on_date date not null default family.today(),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists bonuses_member_idx on family.point_bonuses (member_id, on_date desc);
alter table family.point_bonuses enable row level security;
revoke all on family.point_bonuses from public, anon;
grant select, insert, delete on family.point_bonuses to authenticated;
drop policy if exists bonuses_read on family.point_bonuses;
create policy bonuses_read on family.point_bonuses for select to authenticated
  using (
    family.member_role(member_id) = 'kid'
    and (family.is_parent() or family.is_coparent() or member_id = family.my_member_id())
  );
drop policy if exists bonuses_write on family.point_bonuses;
create policy bonuses_write on family.point_bonuses for all to authenticated
  using (family.is_parent() and family.member_role(member_id) = 'kid')
  with check (family.is_parent() and family.member_role(member_id) = 'kid');
-- (The policy above is "for all", but insert and delete are the only writes granted.)

-- 4. Reward asks. Read through RLS; changed only through the functions below.
create table if not exists family.reward_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references family.members (id) on delete cascade,
  reward_id text not null references family.rewards (id),
  name text not null,
  emoji text not null,
  cost int not null,
  wanted_on date,
  note text check (length(note) <= 120),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  item_id uuid references family.items (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create index if not exists reward_requests_member_idx on family.reward_requests (member_id, created_at desc);
alter table family.reward_requests enable row level security;
revoke all on family.reward_requests from public, anon;
grant select on family.reward_requests to authenticated;
drop policy if exists reward_requests_read on family.reward_requests;
create policy reward_requests_read on family.reward_requests for select to authenticated
  using (family.is_parent() or family.is_coparent() or member_id = family.my_member_id());

-- 5. Each boy's bank. A boy gets his own row; Dad and Mom get every boy's.
-- available = training + bonus - spent - held (held = asks still waiting).
drop function if exists family.points();
create or replace function family.my_points()
returns table (member_id uuid, training int, bonus int, spent int, held int, available int, this_week int)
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
  monday as (select family.today() - (extract(isodow from family.today())::int - 1) as d),
  bank as (
    select k.id,
      coalesce((select sum(d.pts) from days d where d.member_id = k.id), 0)::int as training,
      coalesce((select sum(b.points) from family.point_bonuses b where b.member_id = k.id), 0)::int as bonus,
      coalesce((select sum(r.cost) from family.reward_requests r where r.member_id = k.id and r.status = 'approved'), 0)::int as spent,
      coalesce((select sum(r.cost) from family.reward_requests r where r.member_id = k.id and r.status = 'pending'), 0)::int as held,
      (coalesce((select sum(d.pts) from days d, monday w where d.member_id = k.id and d.on_date >= w.d), 0)
       + coalesce((select sum(b.points) from family.point_bonuses b, monday w where b.member_id = k.id and b.on_date >= w.d), 0))::int as this_week
    from kids k
  )
  select id, training, bonus, spent, held, greatest(0, training + bonus - spent - held), this_week from bank
$$;
revoke all on function family.my_points() from public, anon;
grant execute on function family.my_points() to authenticated;

-- 6. A boy asks for a reward. The date must be one of Dad's nights in the
-- next 5 weeks (a Saturday for the Saturday activity).
create or replace function family.reward_ask(p_reward text, p_on date, p_note text default null)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := family.my_member_id();
  r family.rewards;
  bank int;
  new_id uuid;
begin
  if me is null or family.member_role(me) <> 'kid' then raise exception 'Only the boys can ask for a reward.'; end if;
  select * into r from family.rewards where id = p_reward and active;
  if not found then raise exception 'That reward isn''t available.'; end if;
  if exists (select 1 from family.reward_requests q where q.member_id = me and q.reward_id = r.id and q.status = 'pending') then
    raise exception 'You already asked for that one. Wait for Dad.';
  end if;
  select p.available into bank from family.my_points() p where p.member_id = me;
  if coalesce(bank, 0) < r.cost then raise exception 'Not enough points yet.'; end if;
  if r.pick <> 'none' then
    if p_on is null or p_on < family.today() or p_on > family.today() + 35 then raise exception 'Pick a day in the next 5 weeks.'; end if;
    if family.house_on(p_on) is distinct from 'dad' then raise exception 'Pick one of your nights at Dad''s.'; end if;
    if r.pick = 'dad_saturday' and extract(isodow from p_on) <> 6 then raise exception 'Pick a Saturday.'; end if;
  end if;
  insert into family.reward_requests (member_id, reward_id, name, emoji, cost, wanted_on, note)
  values (me, r.id, r.name, r.emoji, r.cost, case when r.pick = 'none' then null else p_on end,
          left(nullif(btrim(coalesce(p_note, '')), ''), 120))
  returning id into new_id;
  return new_id;
end
$$;

-- The boy takes back his own ask while it's still waiting.
create or replace function family.reward_cancel(p_id uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update family.reward_requests set status = 'cancelled', decided_at = now()
  where id = p_id and member_id = family.my_member_id() and status = 'pending'
$$;

-- Dad approves (puts it on the boy's list for that day) or declines.
create or replace function family.reward_decide(p_id uuid, p_approve boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  q family.reward_requests;
  item uuid;
begin
  if not family.is_parent() then raise exception 'Only Dad can approve rewards.'; end if;
  select * into q from family.reward_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'That ask was already answered.'; end if;
  if p_approve and q.wanted_on is not null then
    insert into family.items (member_id, kind, title, due_on, notes, source)
    values (q.member_id, 'event', q.emoji || ' ' || q.name, q.wanted_on, q.note, 'reward')
    returning id into item;
  end if;
  update family.reward_requests
  set status = case when p_approve then 'approved' else 'declined' end,
      item_id = item, decided_at = now(), decided_by = family.my_member_id()
  where id = p_id;
end
$$;

revoke all on function family.reward_ask(text, date, text) from public, anon;
revoke all on function family.reward_cancel(uuid) from public, anon;
revoke all on function family.reward_decide(uuid, boolean) from public, anon;
grant execute on function family.reward_ask(text, date, text) to authenticated;
grant execute on function family.reward_cancel(uuid) to authenticated;
grant execute on function family.reward_decide(uuid, boolean) to authenticated;

-- 7. Reward items are on Dad's nights, so they don't alert Mom. Same change
-- log as before, with that one skip added.
create or replace function family.log_item_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := family.my_member_id();
  r record := case when tg_op = 'DELETE' then old else new end;
  kid text;
  what text;
begin
  if r.source = 'reward' then return null; end if;
  if actor is null or family.member_role(actor) not in ('parent', 'coparent') then return null; end if;
  if family.member_role(r.member_id) <> 'kid' then return null; end if;
  select m.name into kid from family.members m where m.id = r.member_id;
  what := kid || '''s ' || r.title || ' (' || to_char(r.due_on, 'Dy Mon FMDD') || ')';
  if tg_op = 'INSERT' then what := 'added ' || what;
  elsif tg_op = 'DELETE' then what := 'deleted ' || what;
  elsif new.done is distinct from old.done then
    what := case when new.done then 'checked off ' else 'unchecked ' end || what;
  else what := 'changed ' || what;
  end if;
  insert into family.changes (actor_id, summary) values (actor, what);
  return null;
end
$$;
revoke all on function family.log_item_change() from public, anon, authenticated;

notify pgrst, 'reload schema';
