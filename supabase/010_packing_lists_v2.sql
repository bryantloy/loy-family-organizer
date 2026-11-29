-- Loy family organizer, slice 8b: the boys' packing lists as Bryant set them (Nov 29).
-- Clothes, shoes, chargers and running gear are kept at both houses, so they're
-- off the lists. Optional and soccer-week items say so in their note.
-- Turns off the first draft (added by 009, before this date) and adds the new
-- lists. Safe to run more than once.

update family.packing_items
set active = false
where active and created_by is null and created_at < timestamptz '2026-11-29 20:00:00+00';

insert into family.packing_items (member_id, category, emoji, name, note, switch_on, sort)
select m.id, v.category, v.emoji, v.name, v.note, v.switch_on::date, v.sort
from family.members m
join (values
  ('bryson',  'school', '🎒', 'Backpack', null, null, 1),
  ('bryson',  'school', '📚', 'Homework and folders', null, null, 2),
  ('bryson',  'school', '🥪', 'Lunch box', null, null, 3),
  ('bryson',  'tech',   '💻', 'School laptop', null, null, 4),
  ('bryson',  'tech',   '📱', 'Phone', null, null, 5),
  ('bryson',  'tech',   '🎧', 'Shokz headphones', null, null, 6),
  ('bryson',  'other',  '👛', 'Wallet', null, null, 7),
  ('bryson',  'other',  '🚲', 'Bike', 'Only if you want it', null, 8),
  ('bennett', 'school', '🎒', 'Backpack', null, null, 1),
  ('bennett', 'school', '📚', 'Homework and folders', null, null, 2),
  ('bennett', 'school', '🥪', 'Lunch box', null, null, 3),
  ('bennett', 'tech',   '💻', 'School laptop', null, null, 4),
  ('bennett', 'tech',   '📱', 'Phone', null, null, 5),
  ('bennett', 'tech',   '🎧', 'Shokz headphones', null, null, 6),
  ('bennett', 'other',  '👛', 'Wallet', null, null, 7),
  ('bennett', 'other',  '🛵', 'E-bike', 'Only if you want it', null, 8),
  ('bennett', 'tech',   '🔌', 'E-bike charger', 'Goes with the e-bike', null, 9),
  ('bennett', 'sports', '🎽', 'Soccer backpack', 'Soccer weeks', null, 10),
  ('bennett', 'sports', '🥾', 'Soccer cleats', 'Soccer weeks', null, 11),
  ('bennett', 'sports', '👕', 'Soccer clothes', 'Soccer weeks', null, 12),
  ('bennett', 'sports', '🦵', 'Shin guards', 'Soccer weeks', null, 13),
  ('bennett', 'sports', '⚽', 'Soccer ball', 'Only if you want it', null, 14),
  ('brooks',  'school', '🎒', 'Backpack', null, null, 1),
  ('brooks',  'school', '📁', 'Take-home folder', null, null, 2),
  ('brooks',  'school', '🥪', 'Lunch box', null, null, 3),
  ('brooks',  'clothes','🧥', 'Jacket', null, null, 4),
  ('brooks',  'other',  '🐔', 'Bro Bro', null, null, 5),
  ('brooks',  'sports', '🥾', 'Football cleats', null, null, 6),
  ('brooks',  'sports', '🧦', 'Football base layers', 'If you need them for football', null, 7),
  ('brooks',  'sports', '🏈', 'Broncos jersey', 'Games Sat Dec 5 at 9 and 10', '2026-12-04', 8)
) as v (slug, category, emoji, name, note, switch_on, sort) on v.slug = m.slug
where m.role = 'kid'
  and not exists (
    select 1 from family.packing_items p
    where p.member_id = m.id and p.active and p.name = v.name
  );

notify pgrst, 'reload schema';
