-- Loy family organizer, slice 8: switch-day packing lists.
-- Each boy has a packing list for every switch between houses (the Friday
-- handoff, or any other night the house changes). Items marked "every switch"
-- come back each time; a one-off item belongs to one switch only.
-- The boy taps an item when it's packed. Dad or Mom checks the bag and taps
-- "Looks good", which verifies everything packed so far. Each verified item
-- earns XP once per switch (family.packing_xp(), 5 to start).
-- Who sees what (same as training): a boy sees and checks his own list;
-- Dad and Mom see every boy's, change the lists and verify.
-- Not logged in family.changes and never sent as an alert.
-- Additive only, safe to run more than once.

-- 1. XP for each verified item. Change the number here to change it everywhere.
create or replace function family.packing_xp() returns int
language sql immutable set search_path = '' as $$ select 5 $$;
grant execute on function family.packing_xp() to authenticated;

-- A switch day is a night whose house differs from the night before. A list
-- can be checked from the day before a switch is 14 days out until the day
-- after it (so a parent can still verify the next morning).
create or replace function family.packing_switch_ok(d date) returns boolean
language sql stable security definer set search_path = '' as $$
  select d is not null
     and d between family.today() - 1 and family.today() + 14
     and family.house_on(d) is distinct from family.house_on(d - 1)
$$;
revoke all on function family.packing_switch_ok(date) from public, anon;
grant execute on function family.packing_switch_ok(date) to authenticated;

-- 2. The lists. switch_on is null for "every switch", or the date of the one
-- switch a one-off item is for. Removing an item turns it off (active = false)
-- so XP already earned for it stays.
create table if not exists family.packing_items (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references family.members (id) on delete cascade,
  category text not null default 'other' check (category in ('school', 'tech', 'sports', 'clothes', 'other')),
  emoji text not null default '🎒' check (length(emoji) <= 8),
  name text not null check (length(name) between 1 and 60),
  note text check (length(note) <= 80),
  switch_on date,
  active boolean not null default true,
  sort int not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists packing_items_member_idx on family.packing_items (member_id, active);
alter table family.packing_items enable row level security;
revoke all on family.packing_items from public, anon;
grant select, insert, update on family.packing_items to authenticated;
drop policy if exists packing_items_read on family.packing_items;
create policy packing_items_read on family.packing_items for select to authenticated
  using (
    family.member_role(member_id) = 'kid'
    and (family.is_parent() or family.is_coparent() or member_id = family.my_member_id())
  );
drop policy if exists packing_items_insert on family.packing_items;
create policy packing_items_insert on family.packing_items for insert to authenticated
  with check (family.member_role(member_id) = 'kid' and (family.is_parent() or family.is_coparent()));
drop policy if exists packing_items_update on family.packing_items;
create policy packing_items_update on family.packing_items for update to authenticated
  using (family.member_role(member_id) = 'kid' and (family.is_parent() or family.is_coparent()))
  with check (family.member_role(member_id) = 'kid' and (family.is_parent() or family.is_coparent()));

-- 3. Ticks: one row per item per switch. Read through RLS; changed only
-- through the functions below.
create table if not exists family.packing_checks (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references family.packing_items (id) on delete cascade,
  member_id uuid not null references family.members (id) on delete cascade,
  switch_on date not null,
  checked_at timestamptz not null default now(),
  checked_by uuid,
  verified_at timestamptz,
  verified_by uuid,
  unique (item_id, switch_on)
);
create index if not exists packing_checks_member_idx on family.packing_checks (member_id, switch_on desc);
alter table family.packing_checks enable row level security;
revoke all on family.packing_checks from public, anon;
grant select on family.packing_checks to authenticated;
drop policy if exists packing_checks_read on family.packing_checks;
create policy packing_checks_read on family.packing_checks for select to authenticated
  using (
    family.member_role(member_id) = 'kid'
    and (family.is_parent() or family.is_coparent() or member_id = family.my_member_id())
  );

-- The boy (or Dad or Mom) marks an item packed, or takes the tick back.
-- Once a parent has verified an item, only a parent can take it back.
create or replace function family.packing_check(p_item uuid, p_switch date, p_packed boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := family.my_member_id();
  grown boolean := family.is_parent() or family.is_coparent();
  it family.packing_items;
begin
  select * into it from family.packing_items where id = p_item and active;
  if not found then raise exception 'That item isn''t on the list any more.'; end if;
  if family.member_role(it.member_id) <> 'kid' or not (grown or it.member_id = me) then
    raise exception 'That isn''t your list.';
  end if;
  if not family.packing_switch_ok(p_switch) then raise exception 'That isn''t a switch day coming up.'; end if;
  if it.switch_on is not null and it.switch_on <> p_switch then raise exception 'That item is for a different switch.'; end if;
  if p_packed then
    insert into family.packing_checks (item_id, member_id, switch_on, checked_by)
    values (it.id, it.member_id, p_switch, me)
    on conflict (item_id, switch_on) do nothing;
  else
    if not grown and exists (
      select 1 from family.packing_checks c
      where c.item_id = it.id and c.switch_on = p_switch and c.verified_at is not null
    ) then
      raise exception 'Dad or Mom already checked that one.';
    end if;
    delete from family.packing_checks where item_id = it.id and switch_on = p_switch;
  end if;
end
$$;

-- Dad or Mom checks the bag: verifies everything packed so far for that
-- switch. Returns how many items were verified.
create or replace function family.packing_verify(p_member uuid, p_switch date) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
begin
  if not (family.is_parent() or family.is_coparent()) then raise exception 'Only Dad or Mom can check the bag.'; end if;
  if family.member_role(p_member) <> 'kid' then raise exception 'That isn''t one of the boys.'; end if;
  if not family.packing_switch_ok(p_switch) then raise exception 'That isn''t a switch day coming up.'; end if;
  update family.packing_checks c
  set verified_at = now(), verified_by = family.my_member_id()
  from family.packing_items i
  where c.item_id = i.id and i.active
    and c.member_id = p_member and c.switch_on = p_switch and c.verified_at is null;
  get diagnostics n = row_count;
  return n;
end
$$;

revoke all on function family.packing_check(uuid, date, boolean) from public, anon;
revoke all on function family.packing_verify(uuid, date) from public, anon;
grant execute on function family.packing_check(uuid, date, boolean) to authenticated;
grant execute on function family.packing_verify(uuid, date) to authenticated;

-- 4. Each boy's bank now counts packing XP too (a new "packing" column).
-- Same as slice 7 otherwise.
drop function if exists family.my_points();
create function family.my_points()
returns table (member_id uuid, training int, bonus int, packing int, spent int, held int, available int, this_week int)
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
  monday as (select family.today() - (extract(isodow from family.today())::int - 1) as d),
  bank as (
    select k.id,
      coalesce((select sum(d.pts) from days d where d.member_id = k.id), 0)::int as training,
      coalesce((select sum(b.points) from family.point_bonuses b where b.member_id = k.id), 0)::int as bonus,
      ((select count(*) from packed p where p.member_id = k.id) * family.packing_xp())::int as packing,
      coalesce((select sum(r.cost) from family.reward_requests r where r.member_id = k.id and r.status = 'approved'), 0)::int as spent,
      coalesce((select sum(r.cost) from family.reward_requests r where r.member_id = k.id and r.status = 'pending'), 0)::int as held,
      (coalesce((select sum(d.pts) from days d, monday w where d.member_id = k.id and d.on_date >= w.d), 0)
       + coalesce((select sum(b.points) from family.point_bonuses b, monday w where b.member_id = k.id and b.on_date >= w.d), 0)
       + (select count(*) from packed p, monday w where p.member_id = k.id and p.on_date >= w.d) * family.packing_xp())::int as this_week
    from kids k
  )
  select id, training, bonus, packing, spent, held, greatest(0, training + bonus + packing - spent - held), this_week from bank
$$;
revoke all on function family.my_points() from public, anon;
grant execute on function family.my_points() to authenticated;

-- 5. Starting lists (Claude's draft; change them in the app). Only added for
-- a boy who has no packing items yet, so running this again adds nothing.
insert into family.packing_items (member_id, category, emoji, name, note, switch_on, sort)
select m.id, v.category, v.emoji, v.name, v.note, v.switch_on::date, v.sort
from family.members m
join (values
  ('bryson',  'school',  '🎒', 'Backpack', null, null, 1),
  ('bryson',  'school',  '📚', 'Homework and folders', null, null, 2),
  ('bryson',  'school',  '📐', 'Calculator', null, null, 3),
  ('bryson',  'tech',    '💻', 'School laptop and charger', null, null, 4),
  ('bryson',  'tech',    '📱', 'Phone charger', null, null, 5),
  ('bryson',  'tech',    '🎧', 'Earbuds', null, null, 6),
  ('bryson',  'sports',  '👟', 'Running shoes', null, null, 7),
  ('bryson',  'sports',  '🏃', 'Running clothes', null, null, 8),
  ('bryson',  'clothes', '👕', 'Clothes you want this week', null, null, 9),
  ('bryson',  'clothes', '🧥', 'Hoodie or jacket', null, null, 10),
  ('bryson',  'other',   '💧', 'Water bottle', null, null, 11),
  ('bennett', 'school',  '🎒', 'Backpack', null, null, 1),
  ('bennett', 'school',  '📚', 'Homework and folders', null, null, 2),
  ('bennett', 'tech',    '💻', 'School laptop and charger', null, null, 3),
  ('bennett', 'tech',    '📱', 'Phone charger', null, null, 4),
  ('bennett', 'tech',    '🎧', 'Earbuds', null, null, 5),
  ('bennett', 'sports',  '👟', 'Running shoes', null, null, 6),
  ('bennett', 'sports',  '🏃', 'Running clothes', null, null, 7),
  ('bennett', 'sports',  '🥾', 'Soccer cleats', null, null, 8),
  ('bennett', 'sports',  '🦵', 'Shin guards', null, null, 9),
  ('bennett', 'sports',  '⚽', 'Soccer ball', null, null, 10),
  ('bennett', 'clothes', '👕', 'Clothes you want this week', null, null, 11),
  ('bennett', 'clothes', '🧥', 'Hoodie or jacket', null, null, 12),
  ('bennett', 'other',   '💧', 'Water bottle', null, null, 13),
  ('brooks',  'school',  '🎒', 'Backpack', null, null, 1),
  ('brooks',  'school',  '📁', 'Take-home folder', null, null, 2),
  ('brooks',  'sports',  '🥾', 'Cleats', null, null, 3),
  ('brooks',  'sports',  '⚽', 'Soccer ball', null, null, 4),
  ('brooks',  'clothes', '👕', 'Clothes', null, null, 5),
  ('brooks',  'clothes', '🧥', 'Jacket', null, null, 6),
  ('brooks',  'other',   '🧸', 'Favorite stuffy or toy', null, null, 7),
  ('brooks',  'other',   '💧', 'Water bottle', null, null, 8),
  ('brooks',  'sports',  '🏈', 'Both Broncos jerseys', 'Two games Sat Dec 5: light at 9, dark at 10', '2026-12-04', 9)
) as v (slug, category, emoji, name, note, switch_on, sort) on v.slug = m.slug
where m.role = 'kid'
  and not exists (select 1 from family.packing_items p where p.member_id = m.id);

notify pgrst, 'reload schema';
