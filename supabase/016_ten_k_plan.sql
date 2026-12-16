-- Loy family organizer, slice 13: Bennett's race moved to the 10K.
-- On Dec 15 his mom forwarded the race's reply: his entry moved from the half
-- marathon to the 10K (Sun Jan 17, 2027, 7:00 AM). The app's plan
-- (lib/half-plan.mjs) now has shorter long runs and race-pace runs, so the
-- run-day nudges change to match. Only nudges from today on are rewritten;
-- ones already sent keep their sent mark. A test checks these rows match the
-- plan. Safe to run more than once.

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
  ('2026-12-19', '09:00', '2026-12-19', '🛣️ Long run day: 5 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2026-12-20', '09:00', '2026-12-19', '🛣️ Your 5 mi long run is still to do. Log it in the app when you''re done.'),
  ('2026-12-21', '15:45', '2026-12-21', '🏃 Run day: 3 mi easy. Log it in the app when you''re done.'),
  ('2026-12-23', '15:45', '2026-12-23', '🏃 Run day: 3 mi easy + 6 strides. Log it in the app when you''re done.'),
  ('2026-12-26', '09:00', '2026-12-26', '🛣️ Long run day: 6 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2026-12-27', '09:00', '2026-12-26', '🛣️ Your 6 mi long run is still to do. Log it in the app when you''re done.'),
  ('2026-12-28', '15:45', '2026-12-28', '🏃 Run day: 3 mi easy. Log it in the app when you''re done.'),
  ('2026-12-30', '15:45', '2026-12-30', '🏃 Run day: 3.5 mi with race-pace pieces. Log it in the app when you''re done.'),
  ('2027-01-02', '09:00', '2027-01-02', '🛣️ Long run day: 6.5 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2027-01-03', '09:00', '2027-01-02', '🛣️ Your 6.5 mi long run is still to do. Log it in the app when you''re done.'),
  ('2027-01-04', '15:45', '2027-01-04', '🏃 Run day: 3 mi easy. Log it in the app when you''re done.'),
  ('2027-01-06', '15:45', '2027-01-06', '🏃 Run day: 3 mi with race-pace pieces. Log it in the app when you''re done.'),
  ('2027-01-08', '15:45', '2027-01-08', '🏃 Run day: 2 mi easy. Log it in the app when you''re done.'),
  ('2027-01-09', '09:00', '2027-01-09', '🛣️ Long run day: 5 mi, today or tomorrow. Log it in the app when you''re done.'),
  ('2027-01-10', '09:00', '2027-01-09', '🛣️ Your 5 mi long run is still to do. Log it in the app when you''re done.'),
  ('2027-01-11', '15:45', '2027-01-11', '🏃 Run day: 2.5 mi easy + 4 strides. Log it in the app when you''re done.'),
  ('2027-01-13', '15:45', '2027-01-13', '🏃 Run day: 2 mi easy. Log it in the app when you''re done.'),
  ('2027-01-16', '09:00', '2027-01-16', '🪶 Shakeout: 1.5 mi very easy before race day. Log it in the app when you''re done.')
) as v (on_date, nudge_at, run_from, body)
where m.slug = 'bennett'
  and v.on_date::date >= family.today()
on conflict (member_id, on_date) do update
  set nudge_at = excluded.nudge_at, run_from = excluded.run_from, body = excluded.body;

select on_date, nudge_at, body from family.run_nudges
where on_date >= family.today() order by on_date;
