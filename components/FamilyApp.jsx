'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, configured } from '@/lib/supabase.mjs';
import { todayISO, addDays, fmt, fmtTime, daysBetween } from '@/lib/dates.mjs';
import { HOUSES, houseFor, weekStart, nights, nextChange, upcomingWeeks } from '@/lib/custody.mjs';
import { toEntries, byWhen } from '@/lib/team.mjs';
import { pushSupported, currentSubscription, turnOnAlerts, dropAlerts, pingOtherParent } from '@/lib/alerts.mjs';
import { KidTalkCard, ParentTalkCards } from '@/components/Talk.jsx';
import { DeliveriesCard } from '@/components/Deliveries.jsx';
import { TrainingCard, TrainingSummary, PracticeCard, HalfPlanCard } from '@/components/Training.jsx';
import { PointsCard, RewardInbox, PointsAdmin } from '@/components/Points.jsx';
import { PackingCard, packingWaiting, packingLine } from '@/components/Packing.jsx';
import { ChoreCard, ChoreInbox, JobsCard, choresWaiting, hasReminders, waitingCount } from '@/components/Chores.jsx';
import { hasPlan } from '@/lib/half-plan.mjs';
import { tripsToShow, tripWhen, legLines, tripEntries } from '@/lib/trips.mjs';
import { LoyIcon, LoyBrand, BottomNav, SectionTitle, CustodyHero, PersonHeader, QuickTile, PointsOverview, Attention, CalendarView } from '@/components/LoyDesign.jsx';

const KINDS = [
  ['test', 'Test'],
  ['quiz', 'Quiz'],
  ['project', 'Project'],
  ['homework', 'Homework'],
  ['meet', 'Meet'],
  ['game', 'Game'],
  ['practice', 'Practice'],
  ['event', 'Event'],
  ['appointment', 'Appointment'],
  ['todo', 'To-do'],
];
const KIND_LABEL = { ...Object.fromEntries(KINDS), trip: 'Travel' };

export default function FamilyApp() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!configured) return <Shell><p className="muted">The app isn't connected to its database yet.</p></Shell>;
  if (session === undefined) return <Shell><p className="muted">Loading…</p></Shell>;
  if (!session) return <SignIn />;
  return <Home session={session} />;
}

function Shell({ children }) {
  return (
    <main className="shell">
      <LoyBrand />
      {children}
    </main>
  );
}

// Sign-in names. Nobody types an email: each name maps to a login address
// in Supabase. Dad's is the base address (an env var, so it stays out of the
// repo); each boy's is a "+name" version of it, which needs no account of
// its own and would land in Dad's inbox if anything were ever sent.
const BASE = (process.env.NEXT_PUBLIC_LOGIN_BASE || '').trim().toLowerCase();
const plus = (tag) => {
  const at = BASE.indexOf('@');
  return at > 0 ? `${BASE.slice(0, at)}+${tag}${BASE.slice(at)}` : '';
};
const LOGINS = [
  { name: 'Dad', email: BASE, color: '#2563eb' },
  { name: 'Bryson', email: plus('bryson'), color: '#16a34a' },
  { name: 'Bennett', email: plus('bennett'), color: '#ea580c' },
  { name: 'Brooks', email: plus('brooks'), color: '#9333ea' },
  { name: 'Mom', email: plus('mom'), color: '#db2777' },
];

function SignIn() {
  const [who, setWho] = useState(() => {
    try { return localStorage.getItem('loy-family-who') || ''; } catch { return ''; }
  });
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const login = LOGINS.find((l) => l.email === who);

  async function submit(e) {
    e.preventDefault();
    if (!login) return;
    setBusy(true);
    setError('');
    try { localStorage.setItem('loy-family-who', login.email); } catch {}
    const { error } = await supabase.auth.signInWithPassword({ email: login.email, password });
    if (error) setError(error.message === 'Invalid login credentials' ? "That password doesn't match." : error.message);
    setBusy(false);
  }

  return (
    <Shell>
      <form className="card signin" onSubmit={submit}>
        <p className="muted small">Who's signing in?</p>
        <div className="who-grid">
          {LOGINS.map((l) => (
            <button type="button" key={l.email} className={who === l.email ? 'chip on' : 'chip'} style={{ '--c': l.color }} onClick={() => { setWho(l.email); setError(''); }}>
              {l.name}
            </button>
          ))}
        </div>
        {login && (
          <>
            <input type="email" autoComplete="username" value={login.email} readOnly hidden />
            <label>
              Password
              <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
            </label>
            {error && <p className="error">{error}</p>}
            <button className="primary" disabled={busy}>{busy ? 'Signing in…' : `Sign in as ${login.name}`}</button>
          </>
        )}
      </form>
    </Shell>
  );
}

function useFamilyData(enabled) {
  const [state, setState] = useState({ loading: true, error: '', members: [], pattern: null, overrides: new Map(), items: [], team: [], teamReady: false, changes: [], talkInbox: [], talkMine: null, deliveries: [], deliveriesReady: false, training: [], trainingReady: false, banks: [], rewards: [], requests: [], bonuses: [], pointsReady: false, packItems: [], packChecks: [], packingReady: false, chores: [], choreChecks: [], choresReady: false, jobs: [], jobsReady: false, daysOff: [], daysOffReady: false, trips: [], tripDays: [] });

  const load = useCallback(async () => {
    if (!enabled) return;
    const since = addDays(todayISO(), -60);
    const [m, p, o, i, t, c, ti, tm, dl, tr, pb, rw, rq, bo, pi, pc, ch, cc, jb, tp, ns] = await Promise.all([
      supabase.from('members').select('*').order('sort'),
      supabase.from('custody_pattern').select('*').maybeSingle(),
      supabase.from('custody_overrides').select('*'),
      supabase.from('items').select('*').or(`done.eq.false,due_on.gte.${since}`).order('due_on').order('due_time', { nullsFirst: true }),
      // Broncos practices and games, live from the Broncos app. Until the
      // slice 2 SQL is run this function doesn't exist; the app just skips it.
      supabase.rpc('team_events', { since: todayISO() }),
      // What the other parent changed lately (Dad and Mom only). Skipped until
      // the slice 3 SQL is run.
      supabase.rpc('unseen_changes'),
      // "Want to talk?" asks: a parent's inbox and a boy's own ask. Each
      // returns nothing for everyone else. Skipped until the slice 4 SQL is run.
      supabase.rpc('talk_inbox'),
      supabase.rpc('talk_mine'),
      // Dad's Deliveries list. Only Dad's login gets rows back. Skipped until
      // the slice 5 SQL is run.
      supabase.from('deliveries').select('*').eq('hidden', false).order('expected_on', { nullsFirst: false }),
      // Training (runs, drills, check-ins): a boy gets his own, Dad and Mom
      // every boy's. Skipped until the slice 6 SQL is run.
      supabase.from('training_log').select('*').gte('on_date', addDays(todayISO(), -120)).order('on_date', { ascending: false }).limit(1000),
      // Points and rewards: a boy gets his own bank and asks, Dad and Mom
      // every boy's. Skipped until the slice 7 SQL is run.
      supabase.rpc('my_points'),
      supabase.from('rewards').select('*').eq('active', true).order('sort'),
      supabase.from('reward_requests').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('point_bonuses').select('*').order('created_at', { ascending: false }).limit(50),
      // Switch-day packing lists: a boy gets his own, Dad and Mom every boy's.
      // Skipped until the slice 8 SQL is run.
      supabase.from('packing_items').select('*').eq('active', true).order('sort'),
      supabase.from('packing_checks').select('*').gte('switch_on', addDays(todayISO(), -14)),
      // Chores: a boy gets the chores he's on and his own ticks, Dad and Mom
      // everything. Skipped until the slice 9 SQL is run.
      supabase.from('chores').select('*').order('sort'),
      supabase.from('chore_checks').select('*').gte('on_date', addDays(todayISO(), -8)),
      // Jobs from Dad: open ones, and ones OK'd in the last week. A boy gets
      // the ones he's on. Skipped until the slice 10 SQL is run.
      supabase.from('jobs').select('*').or(`ok_at.is.null,ok_at.gte.${addDays(todayISO(), -8)}`).order('created_at', { ascending: false }),
      // "Dad's away" trips: everyone on the family list reads them. Skipped
      // until the slice 12 SQL (014_trips.sql) is run.
      supabase.from('trips').select('*').gte('ends_on', todayISO()).order('starts_on'),
      // School days off, for school-days-only chore alerts. Skipped until the
      // slice 13 SQL (015_school_day_alerts.sql) is run.
      supabase.from('no_school_days').select('day, note').gte('day', addDays(todayISO(), -1)).order('day'),
    ]);
    const err = m.error || p.error || o.error || i.error;
    setState({
      loading: false,
      error: err ? err.message : '',
      members: m.data || [],
      pattern: p.data || null,
      overrides: new Map((o.data || []).map((r) => [r.night, r])),
      items: i.data || [],
      team: t.error ? [] : toEntries(t.data),
      teamReady: !t.error,
      changes: c.error ? [] : c.data || [],
      talkInbox: ti.error ? [] : ti.data || [],
      talkMine: tm.error ? null : (tm.data || [])[0] || null,
      deliveries: dl.error ? [] : dl.data || [],
      deliveriesReady: !dl.error,
      training: tr.error ? [] : tr.data || [],
      trainingReady: !tr.error,
      banks: pb.error ? [] : pb.data || [],
      rewards: rw.error ? [] : rw.data || [],
      requests: rq.error ? [] : rq.data || [],
      bonuses: bo.error ? [] : bo.data || [],
      pointsReady: !pb.error && !rw.error,
      packItems: pi.error ? [] : pi.data || [],
      packChecks: pc.error ? [] : pc.data || [],
      packingReady: !pi.error && !pc.error,
      chores: ch.error ? [] : ch.data || [],
      choreChecks: cc.error ? [] : cc.data || [],
      choresReady: !ch.error && !cc.error,
      jobs: jb.error ? [] : jb.data || [],
      jobsReady: !jb.error,
      trips: tp.error ? [] : tp.data || [],
      tripDays: tp.error ? [] : tripEntries(tp.data),
      daysOff: ns.error ? [] : ns.data || [],
      daysOffReady: !ns.error,
    });
  }, [enabled]);

  useEffect(() => {
    load();
    const onFocus = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [load]);

  return [state, load];
}

// The app never says "custody" on screen (Bryant's rule): the boys see
// "Where we're staying", Dad and Mom see "Where the boys are staying".
const stayLabel = (me) => (me?.role === 'kid' ? "Where we're staying" : 'Where the boys are staying');

function Home({ session }) {
  const [data, reload] = useFamilyData(true);
  const [tab, setTab] = useState(null);
  const [screen, setScreen] = useState('today');
  const [anchor, setAnchor] = useState(null);
  const [editing, setEditing] = useState(null);
  const [nightEdit, setNightEdit] = useState(null);
  const today = todayISO();
  const email = (session.user.email || '').toLowerCase();
  const me = data.members.find(m => (m.email || '').toLowerCase() === email);
  const isParent = me?.role === 'parent';
  const isMom = me?.role === 'coparent';
  const seesAll = isParent || isMom;
  const changed = () => { reload(); if (seesAll) pingOtherParent(); };
  const signOut = async () => { await dropAlerts(); supabase.auth.signOut(); };
  const byId = useMemo(() => Object.fromEntries(data.members.map(m => [m.id, m])), [data.members]);
  const people = data.members.filter(m => m.role === 'parent' || m.role === 'kid');
  const kids = people.filter(m => m.role === 'kid');
  const tabs = [{ key: 'family', label: 'Family' }, ...people.filter(m => isParent || (isMom ? m.role === 'kid' : m.id === me?.id)).map(m => ({key:m.id,label:m.role==='parent'?'Dad':m.name,color:m.color}))];
  const activeTab = tabs.some(t=>t.key===tab) ? tab : (seesAll?'family':me?.id||'family');
  const current = activeTab==='family' ? null : byId[activeTab];
  const visiblePeople = people.filter(m => isParent || (isMom ? m.role==='kid' : m.id===me?.id));
  function navigate(next, personId, section) {
    if(personId !== undefined) setTab(personId);
    setScreen(next); setAnchor(section||null);
    if(!section) window.scrollTo({top:0,behavior:'auto'});
  }
  useEffect(()=>{ if(anchor){ document.getElementById(anchor)?.scrollIntoView({block:'start',behavior:'auto'}); setAnchor(null); } },[anchor,screen,activeTab]);
  if (data.loading) return <Shell><p className="muted">Loading…</p></Shell>;
  if (!me) return <Shell><div className="card"><p>This account isn't on the family list.</p>{data.error&&<p className="muted small">{data.error}</p>}<button onClick={()=>supabase.auth.signOut()}>Sign out</button></div></Shell>;
  const unread = (seesAll ? data.changes.length + data.talkInbox.length : 0) + (isParent ? data.requests.filter(r=>r.status==='pending').length : 0) + waitingCount(me,data);
  const personal = current || (me.role==='kid'?me:null);
  const itemList = (entries,ids) => <ItemList items={entries} byId={ids} showWho={seesAll} today={today} onEdit={setEditing} reload={changed} empty="No items scheduled."/>;
  const rewardProps = {data,today,reload};
  return <div className="app loy-app">
    <header className="top">
      <div className="top-row"><button className="loy-menu" aria-label="Open more menu" onClick={()=>navigate('more')}><LoyIcon name="more" size={26}/></button><LoyBrand/><button className={'loy-notification'+(unread?' has-update':'')} aria-label={unread?`${unread} updates`: 'Notifications and settings'} onClick={()=>unread?navigate('today','family','loy-inbox'):navigate('more')}><LoyIcon name="bell" size={25}/></button></div>
      <nav className="tabs" role="tablist" aria-label="Family profiles">{tabs.map(t=><button key={t.key} role="tab" aria-selected={activeTab===t.key} className={activeTab===t.key?'tab on':'tab'} style={t.color?{'--c':t.color}:undefined} onClick={()=>navigate('today',t.key)}>{t.label}</button>)}</nav>
    </header>
    <main className="content">
      {data.error&&<p className="error" role="alert">{data.error}</p>}
      {screen==='today'&&(current?<PersonTab person={current} me={me} isParent={isParent} data={data} today={today} onEdit={setEditing} onNight={setNightEdit} reload={changed} reloadOnly={reload} navigate={navigate}/>:<FamilyTab me={me} isParent={isParent} isMom={isMom} seesAll={seesAll} data={data} byId={byId} today={today} onEdit={setEditing} onNight={setNightEdit} reload={changed} reloadOnly={reload} navigate={navigate}/>)}
      {screen==='calendar'&&<CalendarView key={activeTab} data={data} people={visiblePeople} today={today} initialMember={personal?.id} canEdit={seesAll} onNight={setNightEdit} renderItems={itemList}/>}
      {screen==='handoff'&&<>
        <section className="loy-page-title"><LoyIcon name="bag" size={32}/><div><h1>Handoff &amp; packing</h1><p>{stayLabel(me)} and upcoming activities</p></div></section>
        <CustodyHero data={data} today={today} person/>
        <NightStrip data={data} today={today} isParent={seesAll} onNight={setNightEdit}/>
        <WeeksCard data={data} today={today} title={stayLabel(me)}/>
        {data.packingReady?visiblePeople.filter(p=>p.role==='kid'&&(!personal||personal.role==='parent'||personal.id===p.id)).map(p=><PackingCard key={p.id} person={p} me={me} data={data} today={today} reload={reload}/>):<section className="card loy-notice"><SectionTitle icon="bag" title="Packing lists"/><p className="muted small">Packing lists show here once they're set up.</p></section>}
        <section className="card"><SectionTitle icon="calendar" title="Upcoming activities"/>{itemList([...data.items.filter(i=>!i.done),...data.team,...data.tripDays].filter(i=>i.due_on>=today&&i.due_on<=addDays(today,14)&&(!personal||(i.team?i.member_ids.includes(personal.id):i.member_id===personal.id))).sort(byWhen),byId)}</section>
      </>}
      {screen==='rewards'&&<>
        <section className="loy-page-title"><LoyIcon name="rewards" size={32}/><div><h1>Rewards &amp; XP</h1><p>Earn XP · choose experiences</p></div></section>
        {!data.pointsReady&&<section className="card"><p>XP could not be loaded. Refresh to try again.</p><button onClick={reload}>Refresh</button></section>}
        {isParent&&<RewardInbox requests={data.requests} byId={byId} reload={reload}/>}
        {isParent&&<PointsAdmin kids={kids} banks={data.banks} rewards={data.rewards} ready={data.pointsReady} reload={reload} color={me.color}/>}
        {data.pointsReady&&visiblePeople.filter(p=>p.role==='kid'&&(!personal||personal.role==='parent'||personal.id===p.id)).map(p=><div key={p.id} className="loy-stack">{seesAll&&<PersonHeader person={p} bank={data.banks.find(b=>b.member_id===p.id)}/>}<PointsCard person={p} isMe={p.id===me.id} bank={data.banks.find(b=>b.member_id===p.id)} rewards={data.rewards} requests={data.requests} bonuses={data.bonuses} {...rewardProps}/></div>)}
        <section className="card loy-notice"><SectionTitle icon="rewards" title="Collectible cards"/><p className="muted small">Card packs and lifetime achievement levels are planned, not enabled yet.</p></section>
      </>}
      {screen==='more'&&<>
        <section className="loy-page-title"><LoyIcon name="more" size={32}/><div><h1>More</h1><p>Family profiles and app settings</p></div></section>
        <section className="card"><SectionTitle icon="person" title="Family profiles"/><div className="loy-more-list">{tabs.map(t=><QuickTile key={t.key} icon="person" title={t.label} detail="Open dashboard" onClick={()=>navigate('today',t.key)}/>)}</div></section>
        {isParent&&<section className="card"><SectionTitle icon="training" title="Dad's tools"/><div className="loy-more-list"><QuickTile icon="training" title="Coaching &amp; training" detail="Practice planner and training summary" onClick={()=>navigate('today',me.id,'loy-training')}/><QuickTile icon="box" title="Deliveries" detail="Private package tracker" onClick={()=>navigate('today',me.id,'loy-deliveries')}/><QuickTile icon="rewards" title="XP administration" detail="Rewards, prices and bonuses" onClick={()=>navigate('rewards','family')}/></div></section>}
        <section className="card"><SectionTitle icon="bell" title="Notifications"/>{seesAll?<AlertsCard/>:(hasReminders(me,data)||hasPlan(me.slug))?<AlertsCard kid/>:<p className="small muted">Phone alerts for children are planned and not enabled yet.</p>}<p className="small muted">Private talk requests and family changes use the existing notification system.</p></section>
        <section className="card"><SectionTitle icon="person" title="Account"/><p>Signed in as {isParent?'Dad':isMom?'Mom':me.name}</p><button onClick={signOut}>Sign out</button></section>
      </>}
    </main>
    {(screen==='today'||screen==='calendar')&&<button className="fab" aria-label="Quick add" onClick={()=>setEditing({member_id:current?.id||(isMom?kids[0]?.id:me.id),kind:'todo',title:'',due_on:today,due_time:'',notes:''})}>+</button>}
    <BottomNav screen={screen} onNavigate={navigate}/>
    {editing&&<ItemSheet item={editing} me={me} choices={isParent?people:isMom?kids:[me]} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);changed();}}/>}
    {nightEdit&&<NightSheet night={nightEdit} data={data} onClose={()=>setNightEdit(null)} onSaved={()=>{setNightEdit(null);changed();}}/>}
  </div>;
}

function Tonight({ data, today, who }) {
  const t = houseFor(today, data.pattern, data.overrides);
  const next = nextChange(today, data.pattern, data.overrides);
  if (!t) return <section className="card"><p className="muted">This isn't set up yet.</p></section>;
  return (
    <section className={`card tonight h-${t.house}`}>
      <p className="eyebrow">{who ? `${who} tonight` : 'Tonight'}</p>
      <p className="big">{HOUSES[t.house].label}{t.house !== 'travel' ? ' house' : ''}</p>
      {t.note && <p className="small">{t.note}</p>}
      {next && <p className="small">Switches to {HOUSES[next.house].label.toLowerCase()} {fmt(next.date)}{daysBetween(today, next.date) <= 7 ? ` (${daysBetween(today, next.date)} ${daysBetween(today, next.date) === 1 ? 'day' : 'days'})` : ''}</p>}
    </section>
  );
}

function NightStrip({ data, today, isParent, onNight }) {
  const start = weekStart(today, data.pattern);
  const list = nights(start, 14, data.pattern, data.overrides);
  return (
    <section className="card">
      <div className="row-between">
        <h2>Nights</h2>
        <span className="legend"><i className="dot h-dad" />Dad <i className="dot h-mom" />Mom <i className="dot h-travel" />Travel</span>
      </div>
      {[0, 7].map((off) => (
        <div className="strip" key={off}>
          {list.slice(off, off + 7).map((n) => (
            <button
              key={n.date}
              className={`night h-${n.house || 'none'}${n.date === today ? ' today' : ''}${n.source === 'override' ? ' override' : ''}`}
              onClick={() => isParent && onNight(n.date)}
              disabled={!isParent}
              title={n.note || ''}
            >
              <span className="dow">{fmt(n.date, { weekday: 'narrow' })}</span>
              <span className="num">{fmt(n.date, { day: 'numeric' })}</span>
              <span className="who">{n.house ? HOUSES[n.house].short : '·'}</span>
            </button>
          ))}
        </div>
      ))}
      <p className="small muted">Handoff is Friday. {isParent ? 'Tap a night to change it.' : ''}</p>
    </section>
  );
}

function FamilyTab({ me, isParent, isMom, seesAll, data, byId, today, onEdit, onNight, reload, reloadOnly, navigate }) {
  const end=addDays(today,7);
  const entries=[...data.items,...data.team,...data.tripDays].sort(byWhen);
  const current=entries.filter(i=>i.due_on===today);
  const upcoming=entries.filter(i=>!i.done&&i.due_on!==today&&i.due_on<=end);
  return <>
    <CustodyHero data={data} today={today} name={isParent?'Dad':isMom?'Mom':me.name}/>
    <TripCards trips={data.trips} byId={byId} me={me} today={today}/>
    <section className="card"><SectionTitle icon="calendar" title="Today's schedule"><button className="link small" onClick={()=>navigate('calendar')}>Calendar ›</button></SectionTitle><ItemList items={current} byId={byId} showWho={seesAll} today={today} onEdit={onEdit} reload={reload} empty="Nothing scheduled today."/>{isParent&&data.deliveriesReady&&data.deliveries.filter(d=>d.expected_on===today&&d.status!=='delivered').length>0&&<QuickTile icon="box" title="Deliveries expected today" detail={`${data.deliveries.filter(d=>d.expected_on===today&&d.status!=='delivered').length} on the way`} onClick={()=>navigate('today',me.id,'loy-deliveries')}/>}</section>
    <Attention data={data} today={today} isParent={isParent} seesAll={seesAll} packing={seesAll?packingWaiting(data,today):0} onPacking={()=>navigate('handoff','family')} chores={waitingCount(me,data)} onChores={()=>navigate('today','family','loy-chores')} onRewards={()=>navigate('rewards','family')} onChanges={()=>navigate('today','family','loy-inbox')}/>
    <div id="loy-inbox" className="loy-stack loy-anchor">{seesAll&&<ParentTalkCards asks={data.talkInbox} isMom={isMom} reload={reloadOnly}/>} {isParent&&<RewardInbox requests={data.requests} byId={byId} reload={reloadOnly}/>} {seesAll&&<ChangesCard changes={data.changes} reload={reloadOnly}/>}</div>
    {seesAll&&data.choresReady&&<ChoreInbox me={me} data={data} today={today} reload={reloadOnly}/>}
    <div className="loy-overview-grid"><section className="card"><SectionTitle icon="handoff" title="Next handoff"/><QuickTile icon="bag" title="Handoff &amp; packing" detail={`${stayLabel(me)} and upcoming activities`} onClick={()=>navigate('handoff')}/></section><PointsOverview data={data} onClick={()=>navigate('rewards')}/></div>
    <section className="card"><SectionTitle icon="calendar" title="Next 7 days"/><ItemList items={upcoming} byId={byId} showWho={seesAll} today={today} onEdit={onEdit} reload={reload} empty="Nothing else due in the next week."/></section>
    <NightStrip data={data} today={today} isParent={seesAll} onNight={onNight}/>
    {isMom&&<WeeksCard data={data} today={today} title={stayLabel(me)}/>}
    {seesAll&&<AlertsCard/>}
  </>;
}

function PersonTab({person,me,isParent,data,today,onEdit,onNight,reload,reloadOnly,navigate}) {
  const [showDone,setShowDone]=useState(false);
  const mine=data.items.filter(i=>i.member_id===person.id);
  const open=mine.filter(i=>!i.done);
  const done=mine.filter(i=>i.done).reverse();
  const isDad=person.role==='parent';
  const team=data.team.filter(e=>e.member_ids.includes(person.id));
  const away=data.tripDays.filter(e=>e.member_ids.includes(person.id));
  const scheduled=[...mine,...team,...away].filter(i=>i.due_on===today).sort(byWhen);
  const bank=data.banks.find(b=>b.member_id===person.id);
  return <>
    <PersonHeader person={person} bank={data.pointsReady?bank:null}/>
    {!isDad&&<CustodyHero data={data} today={today} person/>}
    {person.role==='kid'&&<TripCards trips={data.trips} byId={data.members.reduce((a,m)=>(a[m.id]=m,a),{})} me={me} today={today}/>}
    <section className="card"><SectionTitle icon="calendar" title="Today's schedule"><button className="link small" onClick={()=>navigate('calendar',person.id)}>Calendar ›</button></SectionTitle><ItemList items={scheduled} byId={{}} today={today} onEdit={onEdit} reload={reload} empty="Nothing scheduled today."/></section>
    <section className="card"><SectionTitle icon="check" title={isDad?'Your list':'Things to work on'}/><ItemList items={open.sort(byWhen)} byId={{}} today={today} onEdit={onEdit} reload={reload} empty="Nothing open. Tap + to add something."/>{done.length>0&&<button className="link small" onClick={()=>setShowDone(v=>!v)}>{showDone?'Hide done':`Show done (${done.length})`}</button>}{showDone&&<ItemList items={done} byId={{}} today={today} onEdit={onEdit} reload={reload}/>}</section>
    {person.id===me.id&&person.role==='kid'&&((data.choresReady&&hasReminders(me,data))||hasPlan(me.slug))&&<AlertsCard kid/>}
    {person.role==='kid'&&data.jobsReady&&<JobsCard person={person} me={me} data={data} today={today} reload={reloadOnly}/>}
    {person.role==='kid'&&data.choresReady&&<ChoreCard person={person} me={me} data={data} today={today} reload={reloadOnly}/>}
    <div className="loy-tile-grid">
      <QuickTile icon="bag" title="Handoff" detail={(!isDad&&packingLine(person,data,today))||`${stayLabel(me)} and upcoming activities`} onClick={()=>navigate('handoff',person.id)}/>
      <QuickTile icon="rewards" title="Rewards" detail={bank?`${bank.available} XP available`:'XP and rewards'} accent onClick={()=>navigate('rewards',person.id)}/>
      <QuickTile icon="training" title="Training" detail={hasPlan(person.slug)?'Half marathon plan, runs and how-tos':'Runs, skills and how-tos'} onClick={()=>navigate('today',person.id,'loy-training')}/>
      {person.id===me.id&&me.role==='kid'?<QuickTile icon="talk" title="Want to talk?" detail="Privately ask Dad, Mom or both" accent onClick={()=>navigate('today',person.id,'loy-talk')}/>:isDad?<QuickTile icon="box" title="Deliveries" detail="Private package tracker" onClick={()=>navigate('today',person.id,'loy-deliveries')}/>:<QuickTile icon="calendar" title="Upcoming events" detail="School and sports" onClick={()=>navigate('calendar',person.id)}/>}
    </div>
    {person.id===me.id&&me.role==='kid'&&<div id="loy-talk" className="loy-anchor"><KidTalkCard me={me} ask={data.talkMine} reload={reloadOnly}/></div>}
    {isDad&&<WeeksCard data={data} today={today} title={stayLabel(me)}/>}
    <TeamCard entries={team} today={today} showSetup={isParent&&isDad&&!data.teamReady}/>
    {person.role==='kid'&&data.pointsReady&&<PointsCard person={person} isMe={person.id===me.id} bank={bank} rewards={data.rewards} requests={data.requests} bonuses={data.bonuses} data={data} today={today} reload={reloadOnly}/>}
    <div id="loy-training" className="loy-stack loy-anchor">
      {person.role==='kid'&&<HalfPlanCard person={person} rows={data.training} ready={data.trainingReady} today={today} reload={reloadOnly}/>}
      {person.role==='kid'&&<TrainingCard person={person} rows={data.training} ready={data.trainingReady} today={today} isMe={person.id===me.id} reload={reloadOnly}/>}
      {isParent&&isDad&&person.id===me.id&&<><PracticeCard color={person.color}/><TrainingSummary kids={data.members.filter(m=>m.role==='kid')} rows={data.training} ready={data.trainingReady} today={today}/></>}
    </div>
    {isParent&&isDad&&person.id===me.id&&<><PointsAdmin kids={data.members.filter(m=>m.role==='kid')} banks={data.banks} rewards={data.rewards} ready={data.pointsReady} reload={reloadOnly} color={person.color}/><div id="loy-deliveries" className="loy-anchor"><DeliveriesCard rows={data.deliveries} ready={data.deliveriesReady} today={today} reload={reloadOnly}/></div></>}
  </>;
}

// "Dad's away": the trip's dates and flights, for the whole family. Shown
// from two weeks before until the day the trip ends.
function TripCards({ trips, byId, me, today }) {
  const shown = tripsToShow(trips, today);
  if (!shown.length) return null;
  return shown.map((t) => {
    const who = byId[t.member_id];
    const name = who?.id === me.id ? 'Your' : who?.role === 'parent' ? "Dad's" : `${who?.name || 'A'}'s`;
    return (
      <section className="card loy-trip" key={t.id}>
        <SectionTitle icon="plane" title={`${name} ${t.title}`}/>
        <p className="loy-trip-when">{tripWhen(t, today)}</p>
        {(t.legs || []).map((leg, i) => {
          const [head, route] = legLines(leg);
          return <div className="loy-trip-leg" key={i}><strong>{head}</strong><span>{route}</span></div>;
        })}
        {t.note && <p className="small muted">{t.note}</p>}
      </section>
    );
  });
}

function TeamCard({ entries, today, showSetup }) {
  const [all, setAll] = useState(false);
  if (showSetup) {
    return (
      <section className="card">
        <h2>Broncos</h2>
        <p className="muted small">The Broncos schedule shows here once the slice 2 setup SQL has been run in Supabase.</p>
      </section>
    );
  }
  if (!entries.length) return null;
  const shown = all ? entries : entries.slice(0, 4);
  return (
    <section className="card">
      <div className="row-between">
        <h2>Broncos</h2>
        <span className="muted small">{entries.filter((e) => e.kind === 'game').length} games left</span>
      </div>
      <ItemList items={shown} byId={{}} today={today} />
      {entries.length > 4 && <button className="link small" onClick={() => setAll((v) => !v)}>{all ? 'Show less' : `Show all ${entries.length}`}</button>}
    </section>
  );
}

// What the other parent changed since you last tapped Got it.
function ChangesCard({ changes, reload }) {
  const [busy, setBusy] = useState(false);
  if (!changes.length) return null;
  const who = changes[0].actor_name;
  const shown = changes.slice(0, 6);
  return (
    <section className="card changes">
      <h2>New from {changes.every((c) => c.actor_name === who) ? who : 'the other parent'}</h2>
      <ul className="change-list">
        {shown.map((c) => (
          <li key={c.id}>
            <span>{c.actor_name} {c.summary}</span>
            <span className="muted small">{new Date(c.at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span>
          </li>
        ))}
      </ul>
      {changes.length > shown.length && <p className="muted small">And {changes.length - shown.length} more.</p>}
      <button disabled={busy} onClick={async () => { setBusy(true); await supabase.rpc('mark_changes_seen'); setBusy(false); reload(); }}>Got it</button>
    </section>
  );
}

// Phone alerts. Dad and Mom get change alerts; a boy gets his chore
// reminders (and Bennett his run-day nudges). Shown until this phone has them on.
function AlertsCard({ kid }) {
  const [state, setState] = useState('checking');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!pushSupported()) return setState('unsupported');
    currentSubscription().then((s) => setState(s && Notification.permission === 'granted' ? 'on' : 'off')).catch(() => setState('off'));
  }, []);
  if (state === 'checking' || state === 'on') return null;
  return (
    <section className="card">
      <h2>Alerts</h2>
      {state === 'unsupported' ? (
        <p className="muted small">This browser can't show alerts yet. On iPhone, open this app in Safari, tap Share, then Add to Home Screen. Open it from that icon and turn alerts on there. On Android, open it in Chrome.</p>
      ) : (
        <>
          <p className="small">{kid ? 'Get a reminder on this phone when a chore alert is due, Dad gives you a job, or it\'s a run day on your plan.' : "Get an alert on this phone when the other parent changes a night or one of the boys' items."}</p>
          {error && <p className="error">{error}</p>}
          <button className="primary" onClick={async () => { setError(''); try { await turnOnAlerts(); setState('on'); } catch (e) { setError(e.message); } }}>Turn on alerts</button>
        </>
      )}
    </section>
  );
}

function WeeksCard({ data, today, title }) {
  const weeks = upcomingWeeks(today, 8, data.pattern, data.overrides);
  return (
    <section className="card">
      <h2>{title || 'Where the boys are staying'}</h2>
      <ul className="weeks">
        {weeks.map((w) => (
          <li key={w.start} className={w.start <= today && today <= w.end ? 'now' : ''}>
            <span>{fmt(w.start, { month: 'short', day: 'numeric' })} – {fmt(w.end, { month: 'short', day: 'numeric' })}</span>
            {w.house === 'mixed' ? (
              <span className="pills">{w.nights.filter((n, i, a) => i === 0 || a[i - 1].house !== n.house).map((n) => <i key={n.date} className={`pill h-${n.house}`}>{HOUSES[n.house]?.short}</i>)}</span>
            ) : (
              <i className={`pill h-${w.house}`}>{HOUSES[w.house]?.label}</i>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ItemList({ items, byId, showWho, today, onEdit, reload, empty }) {
  if (!items.length) return empty ? <p className="muted small">{empty}</p> : null;
  let lastDate = null;
  return (
    <ul className="items">
      {items.map((it) => {
        const head = it.due_on !== lastDate;
        lastDate = it.due_on;
        const who = byId[it.member_id];
        if (it.team) {
          const names = (it.member_ids || []).map((id) => byId[id]).filter(Boolean);
          return (
            <li key={it.id}>
              {head && <p className="date-head">{it.due_on === today ? 'Today' : it.due_on === addDays(today, 1) ? 'Tomorrow' : fmt(it.due_on)}</p>}
              <div className="item team">
                <span className={`team-dot k-${it.kind}`} aria-hidden="true" />
                <div className="item-body">
                  <span className="title">{it.title}</span>
                  <span className="meta">
                    <span className="kind">{KIND_LABEL[it.kind]}</span>
                    {it.due_time && <span>{fmtTime(it.due_time)}</span>}
                    {it.detail && <span>{it.detail}</span>}
                    {showWho && names.map((w) => <span key={w.id} className="who-chip" style={{ '--c': w.color }}>{w.name}</span>)}
                  </span>
                </div>
              </div>
            </li>
          );
        }
        const late = !it.done && it.due_on < today;
        return (
          <li key={it.id}>
            {head && <p className={`date-head${late ? ' late' : ''}`}>{it.due_on === today ? 'Today' : it.due_on === addDays(today, 1) ? 'Tomorrow' : fmt(it.due_on)}{late ? ' · overdue' : ''}</p>}
            <div className={`item${it.done ? ' done' : ''}`}>
              <input type="checkbox" aria-label="Done" checked={it.done} onChange={async (e) => { await supabase.from('items').update({ done: e.target.checked, updated_at: new Date().toISOString() }).eq('id', it.id); reload(); }} />
              <button className="item-body" onClick={() => onEdit({ ...it, due_time: it.due_time ? it.due_time.slice(0, 5) : '', notes: it.notes || '' })}>
                <span className="title">{it.title}</span>
                <span className="meta">
                  <span className="kind">{KIND_LABEL[it.kind] || it.kind}</span>
                  {it.due_time && <span>{fmtTime(it.due_time)}</span>}
                  {showWho && who && <span className="who-chip" style={{ '--c': who.color }}>{who.name}</span>}
                </span>
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ItemSheet({ item, me, choices, onClose, onSaved }) {
  const [f, setF] = useState(item);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const row = {
      member_id: f.member_id,
      kind: f.kind,
      title: f.title.trim(),
      due_on: f.due_on,
      due_time: f.due_time || null,
      notes: f.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    };
    const res = f.id ? await supabase.from('items').update(row).eq('id', f.id) : await supabase.from('items').insert(row);
    setBusy(false);
    if (res.error) return setError(res.error.message);
    onSaved();
  }

  async function remove() {
    if (!confirm('Delete this item?')) return;
    const res = await supabase.from('items').delete().eq('id', f.id);
    if (res.error) return setError(res.error.message);
    onSaved();
  }

  return (
    <Sheet title={f.id ? 'Edit item' : 'Quick add'} onClose={onClose}>
      <form onSubmit={save} className="form">
        {choices.length > 1 && (
          <div className="chips">
            {choices.map((m) => (
              <button type="button" key={m.id} className={f.member_id === m.id ? 'chip on' : 'chip'} style={{ '--c': m.color }} onClick={() => setF((x) => ({ ...x, member_id: m.id }))}>{m.name}</button>
            ))}
          </div>
        )}
        <label>What<input value={f.title} onChange={set('title')} placeholder="Math test, chapter 4" required maxLength={200} autoFocus /></label>
        <div className="two">
          <label>Type
            <select value={f.kind} onChange={set('kind')}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <label>Date<input type="date" value={f.due_on} onChange={set('due_on')} required /></label>
        </div>
        <label>Time (optional)<input type="time" value={f.due_time} onChange={set('due_time')} /></label>
        <label>Notes (optional)<textarea rows={2} value={f.notes} onChange={set('notes')} /></label>
        {error && <p className="error">{error}</p>}
        <div className="row-between">
          {f.id ? <button type="button" className="danger" onClick={remove}>Delete</button> : <span />}
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Sheet>
  );
}

function NightSheet({ night, data, onClose, onSaved }) {
  const cur = houseFor(night, data.pattern, data.overrides);
  const [note, setNote] = useState(cur?.note || '');
  const [error, setError] = useState('');

  async function pick(house) {
    const res = house
      ? await supabase.from('custody_overrides').upsert({ night, house, note: note.trim() || null })
      : await supabase.from('custody_overrides').delete().eq('night', night);
    if (res.error) return setError(res.error.message);
    onSaved();
  }

  return (
    <Sheet title={fmt(night, { weekday: 'long', month: 'short', day: 'numeric' })} onClose={onClose}>
      <p className="small muted">Now: {cur ? HOUSES[cur.house].label : 'unknown'}{cur?.source === 'override' ? ' (changed by hand)' : ' (from the calendar weeks)'}</p>
      <label>Note (optional)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Spring break swap" /></label>
      <div className="pick">
        {Object.entries(HOUSES).map(([k, h]) => (
          <button key={k} className={`pill-btn h-${k}`} onClick={() => pick(k)}>{h.label}</button>
        ))}
      </div>
      {cur?.source === 'override' && <button className="link" onClick={() => pick(null)}>Go back to the calendar weeks</button>}
      {error && <p className="error">{error}</p>}
    </Sheet>
  );
}

function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2>{title}</h2>
          <button className="link" onClick={onClose} aria-label="Close">Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}
