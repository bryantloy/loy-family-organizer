# Loy Family Organizer: handoff

Last updated: Sun Dec 6, 2026, 9:05 AM CT. Kept current as work lands, so a new chat can pick up from here.

## What it is

A private phone app for Bryant, Bryson (14), Bennett (13), Brooks (7) and the boys' mom. It shows whose house each night is, each person's tests, games and to-dos, the Broncos flag football schedule, training, and points the boys spend on rewards.

- **Live:** https://loy-family-organizer-loti.vercel.app
- **Code:** GitHub `bryantloy/loy-family-organizer`
- **Hosting:** Vercel, Bryant's personal team ("Bryant's personal stuff"), project `loti`. Since Nov 29 its deploy links on GitHub say `loy-family-home-app` instead of `loy-family-organizer-loti`, with one Vercel check per commit, so it looks like the same project renamed (not confirmed). The Vercel connector can't see this team. An empty duplicate project in the work Vercel team still needs deleting by hand.
- **Database:** Supabase project `bryants-fun-projects` (id `akekyogbydbxbjaiqjws`), schema `family`. This project is shared with the Loy Travel app (`public` schema) and the Broncos app (`football` schema). The organizer never changes those.
- **Stack:** Next.js 15 app (one client page), supabase-js, Supabase row-level security for all privacy, two Supabase Edge Functions for phone alerts: `family-notify` (change and talk alerts to Dad and Mom) and `family-reminders` (chore reminders to a boy).

## How changes go live

- **Live branch:** Vercel deploys production from `claude/project-thread-q6xb9p`. Each chat session works on its own `claude/...` branch, and going live means fast-forwarding the live branch to it, only after Bryant says yes.
- **SQL:** every database change is one file in `supabase/`, numbered in order. Bryant runs it himself in Supabase's SQL editor, so it goes to him as one copy-paste block in the chat (he's on Android and can't easily open repo files). Copies also go in the project's `family-organizer/` folder. Every file is additive and safe to run twice. The app skips a feature whose SQL hasn't been run yet, so the order is: Bryant runs the SQL, then the app goes live.
- **Checks:** `npm test` (logic tests) and `npx next build`. Privacy rules are tested on a throwaway local Postgres with a stub `auth` schema, signing in as each family member.

## Sign-in and roles

- **Sign-in:** tap your name, then type a password (Brooks uses a 6-digit PIN). Login emails are the env var `NEXT_PUBLIC_LOGIN_BASE` (Dad's) and its `+bryson`, `+bennett`, `+brooks`, `+mom` versions, so nobody types an email.
- **Vercel env vars:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_KEY` (publishable key), `NEXT_PUBLIC_LOGIN_BASE`.
- **Roles** (`family.members.role`): `parent` = Dad, `coparent` = Mom, `kid` = each boy. Helpers: `family.my_member_id()`, `family.is_parent()`, `family.is_coparent()`, `family.member_role(id)`. The Supabase sign-in pool is shared with the other apps, so access is always by the family members list, never just "signed in".
- **The rule Bryant set:** "kids only see their own and I see all". Mom sees the Family tab and every boy's tab, but not Dad's own list.

## Live features

| Feature | Who sees it | SQL file |
|---|---|---|
| Custody nights and weeks | Everyone. Dad and Mom can change a night | `001_family_schema.sql` |
| Lists (tests, games, to-dos) | A boy sees his own. Dad sees all. Mom sees the boys' | `001`, `003` |
| Broncos schedule | Brooks and Dad | `002_broncos_and_school.sql` |
| Mom's login and change alerts | Dad and Mom | `003_mom_login.sql` |
| "Want to talk?" button | Each boy, and the parent(s) he picks | `004_talk_requests.sql` |
| Deliveries | Dad only | `005_deliveries.sql`, `006_delivery_edits.sql` |
| Training | A boy sees his own. Dad and Mom see all three | `007_training.sql` |
| Points and rewards (shown as XP) | A boy sees his own. Dad and Mom see all three. Only Dad approves | `008_points.sql` (live Nov 28) |
| New look (dark theme, bottom tabs, calendar) | Everyone | none (live Nov 28) |
| Switch-day packing lists (live Nov 29) | A boy sees his own. Dad and Mom see all three and edit | `009_packing.sql` (run Nov 29), `010_packing_lists_v2.sql` (run Nov 29) |
| Training rename, drill how-tos, Bennett's half plan (live Nov 30) | Plan on Bennett's tab: Bennett, Dad, Mom | none |
| Chores and chore reminders (live Nov 30) | A boy sees his own. Dad and Mom see all. Dad sets the list and OKs | `011_chores.sql` |
| Chores round two: whoever's first, dog messes, jobs from Dad (live Dec 1, 9 PM CT) | Jobs: a boy sees the ones he's on. Dad and Mom see all. Only Dad gives and OKs jobs | `012_chores_v2.sql` |
| "Dad's away" trip card (live Dec 6, 8:45 AM CT) | Everyone, Mom and each boy included. Only Dad changes it | `014_trips.sql` |

- **Wording rule (Bryant, Nov 28):** the app never says "custody" on screen, since the boys see it. The boys see "Where we're staying"; Dad and Mom see "Where the boys are staying" (`stayLabel()` in `FamilyApp.jsx`), or "house". Code and database names (`custody_pattern`, `custody.mjs`) stay as they are. Pushed live Nov 28, 11:05 PM CT (commit 5b6fe5b) on his yes.
- **Custody nights:** the Google Calendar series "Kids with Bryant" and "Kids with Jessalyn" alternate weekly, with handoff on Friday. Stored as one anchor date (`family.custody_pattern`: Fri Nov 13, 2026 = Dad) plus exceptions in `family.custody_overrides` (tap a night to change it). `family.house_on(date)` gives the same answer in SQL.
- **Lists:** `family.items` holds tests, quizzes, projects, homework, meets, games, practices, events, appointments and to-dos per person. Quick add is the + button.
- **Broncos:** read live from the Broncos app's `football.team_events` through `family.team_events()`, for teams in `family.team_links` (Brooks plays, Dad coaches the OB Broncos 8U). Edit the schedule in the Broncos app.
- **School:** the first ParentSquare items were added by hand. Automatic Gmail reading isn't built yet. ParentSquare emails arrive in Bryant's Gmail, and he hasn't made a Gmail filter yet.
- **Mom and alerts:** when Dad or Mom changes a boy's item or a night, a trigger logs it in `family.changes`. The other parent sees a "New from ..." card and gets a phone alert if they tapped "Turn on alerts". The `family-notify` Edge Function sends the alerts (deploy with JWT verification off). Dad's alerts are on. Mom's phone isn't set up yet, and no test alert has been sent to her.
- **"Want to talk?":** a private card on each boy's tab. He asks Dad, Mom or both, with an optional topic and note. The alert says only "<name> would like to talk", and the ask is deleted after "We talked" or "Never mind". It's reached only through the `talk_*` functions. Live since Nov 28. No boy has tried it yet.
- **Deliveries (Dad's tab only):** packages on the way, from his Shop app orders and shipping mail. He can tap a package to edit it, and the check then only updates its status. There's no Amazon connector, so he edits Amazon packages by hand. No tracking numbers or links are stored.
- **Deliveries routine:** "Deliveries check" runs daily at 7:43 AM, 12:43 PM and 5:43 PM CT. It reads Shop orders and his main Gmail's shipping mail and writes through `family.save_delivery(...)`, which only the service role can call. It posts only when there's a problem. His second "junk" Gmail isn't connected: he was given steps to forward its shipping mail to his main Gmail, and it isn't confirmed done.
- **Training (live Nov 28):** replaces the old Loy Training Club app (`bryantloy/Loy-family-training`), which saved only on one phone.
  - Each boy's tab: Bryson and Bennett log runs (miles, minutes, effort). Every boy picks a drill from his library and taps "I did it", and can fill in a "How I feel" check-in (energy and soreness 1-5). Badges.
  - Dad's tab: each boy's week at a glance, plus the 8U practice plans (Fundamentals or Agility, 60 minutes) and 16 coach drills.
  - The drill and practice text is in `lib/training-data.mjs`, copied word for word from the old app. Rows are saved in `family.training_log`.
  - Training isn't logged in `family.changes` and sends no alerts.
  - The old app's own logs were not imported. Bryant can send its Export JSON backup if he wants them.
- **Training update (built Nov 29 on `claude/project-thread-q6th2m`; pushed live Nov 30, ~4 PM CT, after Bryant checked the preview and said "Let's go live"; no SQL):**
  - Bryant asked (Nov 29) to call the section "Training" instead of drills, let the boys tap a drill to see what it means ("Bryson may not know strides"), and give Bennett a structured plan for his half marathon in January: about 4 runs a week, no runs on soccer days, long runs on weekends.
  - Rename: the drills button and sheet now say Training ("Bennett's training"); the tile reads "Training"; points text says "Training is 20 each"; Dad's summary says "training sessions". Coach drills on Dad's tab keep their name.
  - How-tos: `lib/drill-help.mjs` has a kid-friendly "What is it? / Why it helps / Tip" for every drill (a test checks none is missing), shown above the steps when a drill is tapped. The old app's drill text in `training-data.mjs` is unchanged. Relaxed Strides now also shows for Bennett, since his plan uses strides.
  - Bennett's race: Rock 'n' Roll Arizona Half Marathon, Sun Jan 17, 2027, 7:40 AM start, starts and finishes in Tempe by Tempe Beach Park (course runs through Tempe, Scottsdale and Phoenix; 4-hour limit). Per the race site, each runner picks up their own bib at the expo (no race-day pickup). Registration came from his mom (forwarded to Bryant Oct 28). Race weekend falls on Mom's week (handoff Fri Jan 15).
  - Soccer days: MS soccer practice Tue and Thu (ParentSquare, Coach Lambrecht). Game days aren't known; the plan says skip a run if a game lands on it. Bryant (Nov 30): soccer season starts late January, after the race, so it doesn't get in the way.
  - Plan (`lib/half-plan.mjs`, static, tests in `half-plan.test.mjs`): 7 weeks from Mon Nov 30. Runs Mon, Wed, Fri, and a long run Sat or Sun. Long runs 4, 5, 6.5, 7.5, 9 (Jan 2-3), 6 (taper), then race week (Mon 2.5 + strides, Wed 2, Sat 1.5 shakeout, Sun race). Weekly miles 10.5 to 18 at the peak. Mostly easy effort; three short "steady" runs; strides some Wednesdays. Christmas and New Year's Fridays say "or skip it". Walk breaks encouraged on long runs.
  - On screen: "Half marathon plan" card above Training on Bennett's tab, with a countdown, one week at a time (arrows), each run tappable for a plain-words explanation and "Log this run" (miles filled in). A logged run ticks off the nearest planned run that week (`matchRuns`). Dad's summary shows "half plan N of 4 runs". The card hides a week after race day.
  - Bennett has no runs logged in the app yet (checked Nov 29), so the plan assumes a cross country base. Easy to change in `half-plan.mjs` if Bryant wants it lighter or heavier.
- **Run-day nudge (built Dec 3 on `claude/project-thread-q6th2m`; LIVE Dec 6, ~8:35 AM CT: Bryant ran `supabase/013_run_nudges.sql` and said "All set on that"; live branch fast-forwarded to 6513f0e and `family-reminders` redeployed, version 3, JWT verification off):**
  - Bryant asked (Dec 3): "A run day nudge would help for sure."
  - On each run day of Bennett's half plan, his phone gets that day's run ("🏃 Run day: 2.5 mi easy + 4 strides. Log it in the app when you're done.") at 3:45 PM on weekdays and 9 AM on weekends, Central. Skipped if he already logged a run that day. The long run is nudged Saturday, and again Sunday only if no run was logged since Saturday. None on race day, Christmas or New Year's Day. Goes to his phone wherever he is, so it works at both houses.
  - `lib/half-plan.mjs` makes the rows (`nudges()`, `nudgeSqlValues()`); `013_run_nudges.sql` holds the same 31 rows in `family.run_nudges` (no app access; RLS on, no grants), plus `run_nudges_due()` and `claim_run_nudges()` (service role only), and adds `run_nudges_due()` to the `family-chore-reminders` cron check. A test fails if the SQL rows drift from the plan: if the plan changes, regenerate the values block and rerun the SQL (it updates rows, keeps sent ones).
  - `family-reminders` Edge Function now also claims and sends run nudges (tag `run-<id>`). It must be redeployed (JWT verification off) when this goes live; before 013 is run, the new call just returns nothing.
  - App: Bennett sees "Turn on alerts" on his tab and under More even without reminder chores; the plan card says when the reminders come. Bennett had no phone saved for alerts as of Dec 3, so nothing reaches him until he taps "Turn on alerts" (on iPhone, from the Home Screen app).
  - Dry-run on the live database Dec 3 inside a rolled-back transaction: today's row was due, claimed once, not again.
- **Points and rewards (pushed live Nov 28, 9:30 PM CT, commit 95385a9; Bryant confirmed it shows):**
  - Points are worked out by the database (`family.my_points()`), never typed in: up to 2 drills a day x 20, 1 run a day x 30, plus Dad's bonuses (`family.point_bonuses`, and a minus number takes points back).
  - Rewards (`family.rewards`) and their starting prices: pick dinner 80, pick movie night 120, pick the Saturday activity 200. Dad can change prices in the app.
  - A boy asks for a reward on one of Dad's nights in the next 5 weeks (a Saturday for the Saturday activity). The points are held while it waits. Dad says Yes or No on the Family tab. Yes puts it on the boy's list for that day.
  - Reward items don't alert Mom, since they're on Dad's nights. There's no phone alert to Dad for a new ask yet: he sees it on the Family tab.

- **Switch-day packing lists (built Nov 29 on `claude/packing-list`; pushed live Nov 29, 5:30 PM CT, after Bryant said "let's call it good"; he ran 009 at 9:07 AM and 010 at 5:24 PM CT):**
  - Replaces the "Shared packing lists: not enabled yet" card on the Handoff screen. One card per boy (a boy sees only his own).
  - The list is for the next switch between houses: the switch day itself, the day after (so a parent can still check the bag), or else the next night the house changes within 14 days (`lib/packing.mjs` `packingSwitch`, same window as `family.packing_switch_ok`). First one is Fri Dec 4 (to Mom's).
  - Items are "every switch" or one-off for one switch (`family.packing_items.switch_on`). Dad and Mom add or remove items with Edit list; removing turns it off (`active = false`) so earned XP stays.
  - The boy taps an item when packed. Dad or Mom taps "Looks good", which verifies everything packed so far (`family.packing_verify`). Each verified item earns 5 XP once per switch (`family.packing_xp()`). Only a parent can untick a verified item. Ticks go only through `family.packing_check`.
  - `family.my_points()` gained a `packing` column (dropped and recreated in 009); `available` and `this_week` include it.
  - Brooks gets big emoji tiles; the older boys get a grouped checklist (School, Chargers and tech, Sports, Clothes, Other).
  - Parents see "N packed items to check" in Needs your attention. A boy's Handoff tile reads "Pack for Fri, Dec 4: 3 of 11".
  - 009 seeded Claude's first draft. Bryant revised all three lists Nov 29, and `010_packing_lists_v2.sql` turns the draft off and adds his lists (run on live Nov 29; checked: 8, 14 and 8 active items for Bryson, Bennett and Brooks). His rules: clothes, shoes, chargers, water bottles and running gear are kept at both houses (half a mile apart), so they stay off the lists; optional and soccer-week items say so in their note rather than a new feature.
    - Bryson: backpack, homework and folders, lunch box, school laptop (his work is on it, no calculator), phone, Shokz headphones, wallet, bike (only if he wants it).
    - Bennett: the same eight with an e-bike instead of a bike, plus e-bike charger (goes with the e-bike), soccer backpack, cleats, clothes and shin guards (soccer weeks), soccer ball (optional; he has a second one).
    - Brooks: backpack, take-home folder, lunch box, jacket, Bro Bro (his stuffed chicken from Hawaii, his favorite for now), football cleats, football base layers (if needed), Broncos jersey (one-off for Dec 4; it's one reversible jersey, games Sat Dec 5 at 9 and 10). Football gloves stay in Bryant's car since he coaches.
    - Claude's reading to confirm: Bryson has the regular bike and Bennett the e-bike, and "that needs to go with him" meant the e-bike charger.
  - Decisions Claude made that Bryant may change: either parent verifies, only parents edit lists, 5 XP per item.
  - Not logged in `family.changes`, no alerts.
  - Checked on the live database after Bryant ran 009 (Nov 29): 11, 13 and 9 items for Bryson, Bennett and Brooks (Brooks's 9th is the Dec 4 one-off), new functions and `my_points` packing column present, RLS on both tables.
  - Tested Nov 29 on a throwaway local Postgres (all slices 001-009, run twice): each boy sees only his own list, can't tick a brother's, can't tick a non-switch day or another switch's one-off, can't verify or write tables directly; Mom and Dad verify and edit; XP counts once; reward asks still work with the new `my_points`.

- **Chores (live Nov 30, 7 PM CT, on Bryant's "Yes"; `011_chores.sql` run by Bryant the same evening; `family-reminders` deployed with JWT verification off):**
  - Bryant's ask (Nov 30): simple chores for the boys, his weeks only for now, "but build so if their mom wants the same lists I can add for her later". His list: clothes in the basket, pack lunch and backpack every school night, deodorant (older two only), lay out the next day's clothes, put away laundry, take out trash, pool chlorine, help put away groceries, set the table, clear the table, dishes in the dishwasher, unload the dishwasher, trash cans to the curb Mon or Thu night, cans in Tue or Fri afternoon. Then added: feed the dogs (two scoops of food and the water bowl), any of the 3; let the dogs out and clean up any messes, older two, when they get home before him. Yard work and cooking: left out for now, ideas for later.
  - Tables `family.chores` (name, emoji, note, xp, days 0=Sun..6, part morning/afternoon/evening/anytime, member_ids, mode each/rotate, turn_offset, as_needed, houses, active, sort) and `family.chore_checks` (one row per chore, boy, day; xp filled in at OK). Functions `chore_turn`, `chore_house`, `chore_due`, `chore_done(chore, member, date, done)`, `chore_ok(ids[])`. `my_points()` gained a `chores` column (dropped and recreated).
  - Rules: a chore shows on a day when that day's house is in its `houses` (default `{dad}`): a morning chore goes by where they slept the night before, any other by where they sleep that night. "rotate" chores go one boy per day in the listed order, counted from Mon Nov 30, 2026 plus `turn_offset`. A boy ticks today or yesterday; ticking makes it "waiting for OK" and he can take it back until OK'd. Dad can tick or OK any chore from the last week; his tick is OK'd at once. Mom can do the same only on days at her house (only matters once a chore has "Mom's house too"). Only Dad edits the list (RLS). XP is set at OK time, so changing a chore's XP later doesn't change past XP. "If needed" chores never count against the day's total.
  - Seeded list (Claude's choices on who and when, all Dad's house only): Deodorant (Bryson, Bennett, morning, 5); Unload dishwasher (Bryson/Bennett take turns, morning, 10); Cans back in (Bryson/Bennett turns, Tue and Fri after school, same boy who took them out, 10); Pool chlorine (Bryson/Bennett turns, Wed and Sat after school, 10); Let the dogs out (Bryson/Bennett turns, Mon-Fri after school, 10); Feed the dogs (all three take turns, evening, 10); Set table, Clear table, Dishes in dishwasher (all three, one job each per night, 10 each); Cans to the curb (Bryson/Bennett turns, Mon and Thu evening, 10); Pack lunch and backpack (each, school nights, 10); Lay out tomorrow's clothes (each, school nights, 5); Clothes in the basket (each, every evening, 5); Kitchen trash (Bryson/Bennett turns, if needed, 10); Put away clean laundry (each, if needed, 10); Help put away groceries (each, if needed, 5).
  - Screens: "My chores" card on each boy's tab under his list (Brooks gets big tiles), grouped Morning / After school / Evening / Anytime, plus anything left from yesterday; Dad's "OK N chores" button on it. Family tab: Chores card (each boy's "N of M done today", waiting chores with OK / Not done / OK all, Edit chores). Needs your attention and the bell count chores waiting. Edit chores: tap a chore to change it, Remove (keeps XP), Add a chore (XP, days, when, who, each or take turns, if needed, "Mom's house too"), and one-tap Ideas: make bed, toys away, shoes by the door, match socks, car trash (Brooks); run a load of laundry, bathroom sink and towels, skim the pool, vacuum or sweep (older two). Ideas are not on the list until Dad adds them.
  - Tested: `lib/chores.test.mjs` (8 tests, 41 total pass), build passes. SQL run twice on a throwaway local Postgres after 001-010: boys see only their chores and ticks, can't tick a brother's, another boy's turn, the future or 2+ days back, can't OK or write tables; Mom can't OK or tick on Dad's days, can on her house's days for a "both houses" chore, can't edit; Dad's tick OKs at once; my_points counts chores; anon blocked.
  - Not logged in `family.changes`, no change alerts.
  - **Chore reminders (added Nov 30, same branch, same SQL):** a chore can have a phone alert time (`remind_at`, Central time; "Phone alert" in Edit chores). Each day the chore is on a boy's list, his phone gets "<emoji> <name>. Tap Done in the app once it's done." at that time, unless he already tapped Done. At most once a day, never more than an hour late (`chore_reminders_sent` keeps track). A pg_cron job (`family-chore-reminders`, every 5 minutes) calls the `family-reminders` Edge Function through pg_net only when `chore_reminders_due()` has something; the function sends what `claim_chore_reminders()` hands it (service role only). The SQL turns on pg_cron and pg_net. `save_push` now lets the boys save their phone too; `family-notify` still sends only to Dad and Mom. A boy with a reminder chore sees "Turn on alerts" on his tab and under More. On iPhone, alerts work only from the Home Screen app (Safari, Share, Add to Home Screen) on iOS 16.4 or later. Deploy `family-reminders` with JWT verification off. One reminder chore exists, added by a separate paste so it isn't in the repo's SQL (details in the project-folder copy of this file).
  - **Chores round two (live Dec 1, about 9 PM CT, on Bryant's "Ran it, worked" to "Should I put it live once you've run the SQL?"; `012_chores_v2.sql` run by Bryant; `family-reminders` v2 deployed, JWT verification off):**
    - Why the cans didn't show (Bryant, Dec 1): nothing was broken. Both trash chores took turns, and Mon Nov 30 out and Tue Dec 1 in were both Bryson's turn, so they were only on Bryson's list. The Family tab only showed "N of M done", so Bryant couldn't see which. Fix: the Family tab's Chores card now lists each boy's "Still to do" chores by name. Side note: on a Friday the boys go to Mom's, the afternoon cans-in doesn't show, because after-school chores follow that night's house.
    - "Whoever's first" (third way to share a chore, `mode = 'first'`): shows for every boy listed; the first to tap Done gets it and it shows "Done by <name>" (greyed, not counted) for the others; a second boy's tick is refused. Boys can read checks of "first" chores they're on (new RLS policy). Reminders skip a "first" chore once anyone did it. Bring the trash cans in and Trash cans to the curb switched to it (Bryant: "Throw in both instead of just ones maybe so they both see and hopefully one does").
    - New chore: Clean up any dog messes (💩), anytime, if needed, Bryson and Bennett each, 20 XP (Bryant asked for "worth a decent amount"; usual chores are 5-10).
    - Jobs from Dad (`family.jobs`): Dad taps "Give a job" on the Family tab's Chores card, picks the job, XP (10/20/30/50 or any 1-200) and which boys. It shows right away on those boys' tabs as "Jobs from Dad"; the first to tap Done gets it; Dad OKs it (or Not done, or Take down while open). Dad's own tick on a boy's tab OKs at once. Job XP counts in `my_points()`'s chores column. Boys with alerts on get "⭐ New job from Dad: <job> (+N XP)": the app calls `family-reminders` right after Dad saves, and the 5-minute check also catches new jobs (`claim_job_alerts()`, service role only). Bryson and Bennett now see "Turn on alerts" on their tabs. Functions: `job_done(job, member, done)`, `job_ok(ids[])`, `job_remove(job)`. Bryant's ask (Dec 1): "dad assigns a task (and point amount) and who can do it (there are times I need them to do something and the need to see it if I'm at work and I can text them but this will probably be a better way to get buy in)".
    - Tested: 43 tests pass, build passes; SQL run twice on local Postgres: second boy refused on a "first" chore and a job, brother's first-chore check visible but not his other checks, Brooks can't see or post jobs, only Dad OKs, job XP in my_points, OK'd job can't be taken down.

- **"Dad's away" trips (live Dec 6, about 8:45 AM CT, on Bryant's "I ran, throw it in."; he ran `supabase/014_trips.sql` the same morning; checked: one trip, 2 flights, RLS on, 2 policies):**
  - Bryant asked (Dec 4): "Make the flight details available to everyone in family even ex wife she is helping facilitate kids taking dogs out a couple times for me."
  - `family.trips` (member_id, title, starts_on, ends_on, legs jsonb, note). Every family member reads it (`my_member_id() is not null`); only Dad writes (RLS). No confirmation codes or hotel details are stored.
  - 014 seeds Dad's Atlanta work trip (DARM kickoff): away Sun Dec 6 to Thu Dec 10, 2026. Out Delta 3067, Pensacola 8:00 AM CT to Atlanta 10:18 AM ET. Home Delta 3103, Atlanta 8:10 AM ET to Pensacola 8:29 AM CT. Checked Dec 4 against the flight confirmation PDF in his Gmail.
  - On screen: a teal "Dad's Atlanta work trip" card under the house card on the Family tab (everyone) and on each boy's tab (where the boys land), from two weeks before the trip until its last day. It reads "Away Sun, Dec 6 to Thu, Dec 10 (in 2 days)", then "Away now, back Thu, Dec 10", then "Flying home today". Each flight is one row. Dad sees "Your Atlanta work trip". `lib/trips.mjs` does the wording (tests in `trips.test.mjs`).
  - No in-app editor yet: a future trip is one more insert into `family.trips` (copy the 014 insert). Not logged in `family.changes`, no alerts.
  - Numbered 014 because `013_run_nudges.sql` (run-day nudge) came first; that one is live now, and this branch has the live code merged in (Dec 6).
  - Dec 6: Bryant didn't see the card. Checked: `family.trips` doesn't exist on the live database, so 014 hasn't been run, and the code isn't live either. Both flights (and the hotel, dinner, kickoff and panel) were already on his Google Calendar, so no events were added.
  - **Trip on the calendar (live Dec 6, about 9:05 AM CT, on Bryant's "Yes"; no SQL):** Bryant asked (Dec 6): "We have it on the home screen but it's not feeding me over here can it show here too so I can see upcoming by day easily?" Each trip now also makes read-only "Travel" rows (teal dot): on flight days one row per flight, "Flight to Atlanta" at its Central time (8:00 AM; the home flight shows 7:10 AM, its detail says 8:10 AM ET), and "Atlanta work trip" on the days between. They show in Calendar (Month dots, Week, Agenda, the person filter), on Today's schedule (Family tab and Dad's tab) and in Upcoming activities on the handoff screen. Day colors still mean the boys' overnight house. `tripEntries()` and `centralTime()` in `lib/trips.mjs`; the calendar only gets trips that haven't ended (same query as the card).
  - Tested Dec 4: 46 tests pass, build passes; 014 run twice on a throwaway local Postgres: one row after two runs; Bryson and Mom read it; a stranger sees nothing; Mom and a boy can't change or delete it; Dad can.

## Build order (what's left)

Agreed with Bryant on Nov 28 (packing lists were added from his Tasks page Nov 29, ahead of chores):

1. ~~Training moves in~~ (done, live).
2. **Points and rewards:** built and tested. Bryant ran `008_points.sql` Nov 28 and it checked out on the live database (rewards, privacy rules, custody overrides, each person's view). On his yes it was pushed to the live branch (commit 95385a9). Bryant confirmed on his phone that it shows (9:46 PM). The live site can't be loaded from the cloud session, so going-live checks are his.
**Visual redesign (pushed live Nov 28, 10:18 PM CT, commit 20dc9c7, after Bryant checked the Vercel preview and said "That looks good"):** Bryant had ChatGPT design a new look and sent it as one file (kept out of the repo at his ask; a copy is in the project folder's `family-organizer/reference/`). Applied on `claude/project-thread-nqxl70` on top of the live code: dark navy theme, the coastal logo (`public/loy-coastal.png`, cut from the approved mockup's header on Nov 28), bottom tabs (Today, Calendar, Handoff, Rewards, More), month/week/agenda calendar, and new Today and personal screens built from the existing cards. New files `components/LoyDesign.jsx` and `app/loy-design.css`. No database change. Talk, deliveries, training, points and who-sees-what are unchanged. Tests and build pass. Bryant chose "XP" as the word for points everywhere on screen (the database still calls them points). Three cards say "not enabled yet": shared packing lists, collectible cards, and phone alerts for the boys. The Friday 4 PM handoff shown matches his calendar. Dad's tab now reads "Dad". There has never been a Mom tab: Mom gets the Family tab and the boys' tabs.

3. **Chores:** live Nov 30 (see above).
4. **1:1 days:** a boy asks for a day with Dad (400 points). On Dad's week, Dad's OK is enough. On Mom's week, Mom gets an alert and must OK it too. The day shows on the custody calendar for that boy only. `custody_overrides` is for the whole family, so this needs its own per-boy mark. Points come off once both have said yes.
5. **Retire the old Loy Training Club app** once Bryant has checked the new one.

Ideas for later: a phone alert to Dad for reward asks, letting Mom give bonus points, automatic school email reading, yard work and cooking chores (Bryant, Nov 30: "leave out the yard, cooking for now and consider for later"), chores at Mom's house if she wants them (one tick per chore in Edit chores).

### Ideas from an outside review (ChatGPT, Nov 28)

Bryant shared a planning doc from a ChatGPT session as "an outside set of eyes" and said he isn't sold on changing everything. Its full text is saved in the project folder as `family-organizer/reference/chatgpt-master-handoff-v1.md`, and its v1.1 (which folds in this file) as `chatgpt-master-handoff-v1.1.md`. Its v1.1 lists 008 as not run: Bryant ran it Nov 28 and it was checked on the live database. Nothing below is agreed yet; these are candidates to put to him.

- **Switch-day packing list (strongest idea, now built, see above):** one shared list per boy for each handoff. Permanent items come back every switch, one-off items for that switch only. The boy checks an item, either parent verifies it, and verified items earn points once. Brooks gets big picture tiles. Fits in before or with chores.
- **More phone alerts for the boys:** boys can turn alerts on since chore reminders (Nov 30), but only get reminders. They might want one when Dad says yes to a reward or a packing item is verified.
- **Collectible cards from the Loy Travel app:** small, frequent rewards and pack openings, kept separate from spendable points. Must not copy the travel app's open (anonymous) database rules.
- **Mom offering her own rewards** for her weeks, which she approves. Open question for Bryant.
- **Lifetime points kept separate from spendable points**, for levels and badges later.
- **Points are positive only:** the doc suggests no taking points away as punishment. The app's minus bonus is meant only to fix mistakes.
- **Bigger ideas, later:** a Today screen and bottom tabs, month calendar, separating events from to-dos, per-child custody exceptions and handoff time, transport (who drives), school email import with a review inbox, a more reliable alert queue.
- **Conflict to settle:** the doc says Bryant had a separate training rebuild underway and not to migrate the old app. Training has since been rebuilt in the organizer at his ask and is live. Ask whether that other rebuild still matters.
- **Prices differ:** the doc suggested 100 / 250 / 500 (dinner / weekend activity / 1:1 day). The app uses 80 / 120 / 200 and 400 planned for a 1:1 day; Dad can change prices in the app.

## Open items

- The GitHub repo is public (checked Nov 28) and holds the boys' names, school items and this file. Recommended Bryant make it private (GitHub repo Settings, General, Danger Zone, Change visibility). Not done yet.
- Mom's phone alerts aren't set up or tested.
- The first real test of "Want to talk?" will be a boy tapping it.
- The empty duplicate Vercel project in the work team is still to be deleted (Bryant will do it).
- Forwarding from the junk Gmail isn't confirmed.
- Work email and calendar were tabled for good (work uses its own Claude).

## Repo map

- `components/FamilyApp.jsx`: sign-in, data loading, screens, lists, nights.
- `components/LoyDesign.jsx`, `app/loy-design.css`: the visual redesign (header, bottom tabs, calendar, custody header).
- `components/Talk.jsx`, `Deliveries.jsx`, `Training.jsx`, `Points.jsx`, `Packing.jsx`, `Chores.jsx`: one file per feature.
- `lib/*.mjs`: logic with tests (`custody`, `team`, `deliveries`, `training`, `points`, `packing`, `chores`, `dates`, `alerts`, `half-plan`). `lib/drill-help.mjs` holds the drill and run-type explanations.
- `supabase/001...011_*.sql`: the database, in order. `supabase/functions/family-notify/`: change and talk alerts. `supabase/functions/family-reminders/`: chore reminders.
- `scripts/make-icon.py`: draws the home-screen icons (`public/icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) from the approved mockup screenshot (not in the repo): the slanted LOY and runners from the header, over a sunset, pier and dune grass. Pushed live Nov 28, 10:25 PM CT (commit 05bd532) after Bryant said "Perfect". Phones keep old icons: remove and re-add the app to see it.
- `README.md`: the setup steps.
