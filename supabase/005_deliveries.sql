-- Loy family organizer, slice 5: Dad's Deliveries list.
-- Packages on the way to Dad and when they should arrive, on Dad's own tab.
-- Only Dad's login can see or change it: the boys and Mom get no rows, and
-- nothing here is logged in family.changes or sent as an alert.
-- Rows come from a check of his Shop app orders and shipping mail (through
-- family.save_delivery, which only the database owner and service role can
-- call), or Dad adds one by hand in the app.
-- Stored: store, item, carrier, status, expected day. No tracking or order
-- numbers and no links: the routine's own order key is kept only as a hash,
-- so it can update the same row next time. Additive only, safe to rerun.

create table if not exists family.deliveries (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'manual' check (source in ('shop', 'email', 'manual')),
  source_key text unique,
  merchant text not null check (length(merchant) between 1 and 80),
  item text check (length(item) <= 160),
  carrier text check (length(carrier) <= 40),
  status text not null default 'in_transit'
    check (status in ('ordered', 'preparing', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'delayed', 'problem')),
  expected_on date,
  delivered_on date,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deliveries_open_idx on family.deliveries (hidden, status, expected_on);

alter table family.deliveries enable row level security;
revoke all on family.deliveries from public, anon;
grant select, insert, update, delete on family.deliveries to authenticated;
grant select, insert, update, delete on family.deliveries to service_role;

-- Dad only. Mom (coparent) and the boys match nothing.
drop policy if exists deliveries_dad on family.deliveries;
create policy deliveries_dad on family.deliveries for all to authenticated
  using (family.is_parent()) with check (family.is_parent());

-- For the deliveries check only. Adds a package or updates the one with the
-- same key. p_key is the check's own id for the order or shipment (for
-- example 'shop:' plus the Shop order id); only its hash is kept.
-- A package already marked delivered (by the check or by Dad) never moves
-- back to "on the way", and one Dad removed stays removed.
create or replace function family.save_delivery(
  p_source text,
  p_key text,
  p_merchant text,
  p_item text default null,
  p_carrier text default null,
  p_status text default 'in_transit',
  p_expected_on date default null,
  p_delivered_on date default null
) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  k text := md5(btrim(p_key));
  s text := coalesce(nullif(p_status, ''), 'in_transit');
begin
  if nullif(btrim(coalesce(p_key, '')), '') is null then raise exception 'A key is needed.'; end if;
  insert into family.deliveries as d (source, source_key, merchant, item, carrier, status, expected_on, delivered_on)
  values (p_source, k, left(btrim(p_merchant), 80), left(nullif(btrim(coalesce(p_item, '')), ''), 160),
          left(nullif(btrim(coalesce(p_carrier, '')), ''), 40), s, p_expected_on,
          case when s = 'delivered' then coalesce(p_delivered_on, (now() at time zone 'America/Chicago')::date) end)
  on conflict (source_key) do update set
    merchant = excluded.merchant,
    item = coalesce(excluded.item, d.item),
    carrier = coalesce(excluded.carrier, d.carrier),
    status = case when d.status = 'delivered' then d.status else excluded.status end,
    expected_on = coalesce(excluded.expected_on, d.expected_on),
    delivered_on = case when d.status = 'delivered' then d.delivered_on else excluded.delivered_on end,
    updated_at = now();
end
$$;

-- Clears out old rows: delivered over 14 days ago, or removed over 30 days ago.
create or replace function family.tidy_deliveries() returns int
language sql volatile security definer set search_path = '' as $$
  with gone as (
    delete from family.deliveries d
    where (d.status = 'delivered' and d.delivered_on < (now() at time zone 'America/Chicago')::date - 14)
       or (d.hidden and d.updated_at < now() - interval '30 days')
    returning 1
  )
  select count(*)::int from gone
$$;

revoke all on function family.save_delivery(text, text, text, text, text, text, date, date) from public, anon, authenticated;
revoke all on function family.tidy_deliveries() from public, anon, authenticated;
grant execute on function family.save_delivery(text, text, text, text, text, text, date, date) to service_role;
grant execute on function family.tidy_deliveries() to service_role;

-- What was on the way when this was written (Shop app and shipping mail,
-- Nov 28 evening). Later checks update these rows.
select family.save_delivery('shop', 'shop:01a218d5-d770-7756-a18c-83e863caeb3f', 'Sprints', 'Blind box: 3 tops and a hat', 'FedEx', 'in_transit', '2026-11-28');
select family.save_delivery('shop', 'shop:01a22132-0c9d-71f4-b727-16a5a13d8509', 'Sports Research', 'Omega-3 fish oil, 90 softgels', null, 'preparing');
select family.save_delivery('email', 'mail:eatshameless.com:2026-11-24', 'Shameless Snacks', '14 bags of gummies', 'UniUni', 'shipped');
select family.save_delivery('shop', 'shop:01a20cec-1e19-739c-a444-5bbd0585485e', 'Amazon', 'Order from Nov 24', null, 'in_transit');

notify pgrst, 'reload schema';
