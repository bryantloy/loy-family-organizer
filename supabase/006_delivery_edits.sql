-- Loy family organizer, slice 5b: Dad can edit a package on his Deliveries
-- list, and the scheduled check keeps his edits. Once Dad edits a package,
-- the check still updates its status (on the way, delivered, ...), but leaves
-- his store, item, carrier and expected day alone. Additive only, safe to rerun.

alter table family.deliveries add column if not exists edited boolean not null default false;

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
    merchant = case when d.edited then d.merchant else excluded.merchant end,
    item = case when d.edited then d.item else coalesce(excluded.item, d.item) end,
    carrier = case when d.edited then d.carrier else coalesce(excluded.carrier, d.carrier) end,
    status = case when d.status = 'delivered' then d.status else excluded.status end,
    expected_on = case when d.edited then d.expected_on else coalesce(excluded.expected_on, d.expected_on) end,
    delivered_on = case when d.status = 'delivered' then d.delivered_on else excluded.delivered_on end,
    updated_at = now();
end
$$;

revoke all on function family.save_delivery(text, text, text, text, text, text, date, date) from public, anon, authenticated;
grant execute on function family.save_delivery(text, text, text, text, text, text, date, date) to service_role;

notify pgrst, 'reload schema';
