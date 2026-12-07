// family-reminders: sends a boy the phone alert for a chore that has a
// reminder time (family.chores.remind_at), when it's due and he hasn't tapped
// Done yet. A database job (see 011_chores.sql) calls this every 5 minutes,
// only when something is due. It sends only what claim_chore_reminders hands
// over, and that marks each one sent, so calling it again (or by anyone)
// sends nothing new. It uses the alert keys family-notify made; if there are
// none yet, it sends nothing.
// Since slice 10 (012_chores_v2.sql) it also tells the boys about a new job
// from Dad. The app calls it right after Dad gives a job, and the 5-minute
// check catches any it missed. claim_job_alerts marks each job alerted.
// Since slice 11 (013_run_nudges.sql) it also sends Bennett's run-day nudge
// for his half marathon plan, skipped if he already logged that run.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    db: { schema: 'family' },
    auth: { persistSession: false },
  });

  const { data: keys } = await db.from('push_keys').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (!keys) return json({ sent: 0, note: 'no alert keys yet' });
  webpush.setVapidDetails('https://loy-family-organizer-loti.vercel.app', keys.public_key, keys.private_key);

  const { data: due, error } = await db.rpc('claim_chore_reminders');
  if (error) return json({ error: error.message }, 500);
  // Before slice 10 is run there's no claim_job_alerts; that's fine.
  const { data: jobs } = await db.rpc('claim_job_alerts');
  // Before slice 11 is run there's no claim_run_nudges; that's fine too.
  const { data: runs } = await db.rpc('claim_run_nudges');

  const notes: { kid: string; body: string; tag: string }[] = [];
  for (const r of due || []) {
    notes.push({ kid: r.kid_id, body: `${r.chore_emoji} ${r.chore_name}. Tap Done in the app once it's done.`, tag: `remind-${r.kid_id}` });
  }
  for (const j of jobs || []) {
    const many = (j.kid_ids || []).length > 1;
    for (const kid of j.kid_ids || []) {
      notes.push({
        kid,
        body: `${j.job_emoji} New job from Dad: ${j.job_name} (+${j.job_xp} XP).${many ? " Whoever's first gets it." : ''}`,
        tag: `job-${kid}-${j.job_name}`.slice(0, 60),
      });
    }
  }

  for (const r of runs || []) {
    notes.push({ kid: r.kid_id, body: r.body, tag: `run-${r.kid_id}` });
  }

  let sent = 0;
  for (const n of notes) {
    const { data: subs } = await db.from('push_subscriptions').select('endpoint, p256dh, auth').eq('member_id', n.kid);
    const payload = JSON.stringify({ title: 'Loy Family', body: n.body, tag: n.tag });
    for (const s of subs || []) {
      try {
        // An alert that's an hour old is no use, so it expires then.
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: 'high' });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
      }
    }
  }
  return json({ sent });
});
