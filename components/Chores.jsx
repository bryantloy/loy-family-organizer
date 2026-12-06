'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase.mjs';
import { addDays, fmt } from '@/lib/dates.mjs';
import { PARTS, PART_LABEL, DAY_SETS, DAY_SHORT, MODES, CHORE_IDEAS, daysText, choresFor, choreState, nextChoreDay, canApprove, housesOf, turnOf, jobsFor, jobState, jobsWaiting, alertsOn, dayOffRuns } from '@/lib/chores.mjs';

// Chores (supabase/011_chores.sql). Each boy sees his chores for the day on
// his tab and taps Done. Dad taps OK and the XP goes in. Dad sets the list.
// Every chore is Dad's house only for now; "Mom's house too" turns one on
// for Mom's weeks later. Brooks gets big picture tiles.
const SIMPLE = ['brooks'];

// One boy's chores for today (and anything left from yesterday).
export function ChoreCard({ person, me, data, today, reload }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const isMe = person.id === me.id;
  const simple = SIMPLE.includes(person.slug);
  const { chores, choreChecks: checks, pattern, overrides } = data;
  const list = choresFor(chores, person.id, today, pattern, overrides);
  const s = choreState(list, checks, person.id, today);
  const yday = addDays(today, -1);
  const left = choresFor(chores, person.id, yday, pattern, overrides).filter((c) => !c.as_needed);
  const ys = choreState(left, checks, person.id, yday);
  const leftOpen = left.filter((c) => !['ok', 'taken'].includes(ys.state[c.id]));
  const title = isMe ? (simple ? 'My chores!' : 'My chores') : `${person.name}'s chores`;

  if (!list.length && !leftOpen.length) {
    const next = nextChoreDay(chores, person.id, today, pattern, overrides);
    return (
      <section className="card chores">
        <h2>{title}</h2>
        <p className="muted small">No chores today.{next ? ` Next: ${fmt(next)}.` : ''}</p>
      </section>
    );
  }

  const checkOf = (c, d) => checks.find((k) => k.chore_id === c.id && k.member_id === person.id && k.on_date === d);

  async function tap(c, d, st) {
    const grown = canApprove(me, c, d, pattern, overrides);
    if (!isMe && !grown) return;
    setBusy(c.id + d);
    setError('');
    let res;
    if (grown && st === 'done') res = await supabase.rpc('chore_ok', { p_ids: [checkOf(c, d).id] });
    else if (st === 'ok' && !grown) res = { error: null };
    else if (st === 'ok' && !window.confirm(`Take back ${c.name}? The XP comes off.`)) res = { error: null };
    else res = await supabase.rpc('chore_done', { p_chore: c.id, p_member: person.id, p_date: d, p_done: st === 'open' });
    setBusy('');
    if (res.error) setError(res.error.message);
    reload();
  }

  const waitingIds = [...list.map((c) => [c, today]), ...leftOpen.map((c) => [c, yday])]
    .filter(([c, d]) => canApprove(me, c, d, pattern, overrides))
    .map(([c, d]) => checkOf(c, d))
    .filter((k) => k && !k.ok_at);
  const waitingXp = waitingIds.reduce((n, k) => n + (chores.find((c) => c.id === k.chore_id)?.xp || 0), 0);

  async function okAll() {
    setBusy('all');
    setError('');
    const res = await supabase.rpc('chore_ok', { p_ids: waitingIds.map((k) => k.id) });
    setBusy('');
    if (res.error) setError(res.error.message);
    reload();
  }

  const rows = (items, d, st) => items.map((c) => {
    const state = st.state[c.id];
    const grown = canApprove(me, c, d, pattern, overrides);
    const can = state !== 'taken' && ((isMe && state !== 'ok') || grown);
    const by = st.takenBy?.[c.id] && data.members.find((m) => m.id === st.takenBy[c.id])?.name;
    const alert = alertsOn(c, d, data.daysOff) && d === today;
    return { c, d, state, can, by, alert };
  });

  return (
    <section className={`card chores${simple ? ' simple' : ''}`} style={{ '--c': person.color }}>
      <h2>{title}</h2>
      {s.total > 0 && (
        <>
          <div className="pack-progress" aria-label={`${s.finished} of ${s.total} done`}>
            <span style={{ width: `${Math.round((s.finished / s.total) * 100)}%` }} />
          </div>
          <p className="muted small">{s.finished} of {s.total} done today{isMe ? ' · Dad OKs them for XP' : ''}</p>
        </>
      )}
      {simple ? (
        <>
          <ChoreTiles rows={rows(list, today, s)} busy={busy} onTap={tap} />
          {leftOpen.length > 0 && <><p className="eyebrow">From yesterday</p><ChoreTiles rows={rows(leftOpen, yday, ys)} busy={busy} onTap={tap} /></>}
        </>
      ) : (
        <>
          {PARTS.map(([part, label]) => {
            const items = list.filter((c) => c.part === part);
            if (!items.length) return null;
            return <div key={part}><p className="eyebrow">{label}</p><ChoreRows rows={rows(items, today, s)} busy={busy} onTap={tap} /></div>;
          })}
          {leftOpen.length > 0 && <div><p className="eyebrow">From yesterday</p><ChoreRows rows={rows(leftOpen, yday, ys)} busy={busy} onTap={tap} /></div>}
        </>
      )}
      {s.total > 0 && s.finished === s.total && <p className="pack-done">{simple ? 'All done! ⭐' : 'All done for today.'}</p>}
      {waitingIds.length > 0 && (
        <button className="primary" disabled={busy === 'all'} onClick={okAll}>
          {busy === 'all' ? 'Saving…' : `OK ${waitingIds.length} chore${waitingIds.length === 1 ? '' : 's'}, +${waitingXp} XP`}
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}

const MARK = { open: '', done: '✓', ok: '⭐', taken: '–' };

// "07:00:00" -> "7:00 AM"
export function clock(t) {
  const [h, m] = String(t).split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

// Should this person see the turn-on-alerts card? Boys with a chore alert,
// and the older boys once Dad can send them jobs.
export const hasReminders = (me, data) => (data.chores || []).some((c) => c.active && c.remind_at && c.member_ids.includes(me.id))
  || (me.role === 'kid' && !SIMPLE.includes(me.slug) && !!data.jobsReady);
const SAY = { open: 'not done yet', done: 'done, waiting for OK', ok: 'OK\'d', taken: 'a brother did it' };

function ChoreRows({ rows, busy, onTap }) {
  return (
    <ul className="train-list">
      {rows.map(({ c, d, state, can, by, alert }) => (
        <li key={c.id + d} className={state === 'taken' ? 'muted' : ''}>
          <button className={`pack-box ${state === 'ok' ? 'verified' : state === 'done' ? 'packed' : ''}`} disabled={!can || busy === c.id + d} onClick={() => onTap(c, d, state)} aria-label={`${c.name}, ${SAY[state]}`}>{MARK[state]}</button>
          <div className="train-body">
            <span className="title">{c.emoji} {c.name}</span>
            <span className="meta">{[c.as_needed && 'If needed', c.note, c.mode === 'first' && state === 'open' && "Whoever's first gets it", alert && state === 'open' && `Alert at ${clock(c.remind_at)}`, state === 'done' && 'Waiting for OK', state === 'taken' && `Done by ${by || 'a brother'}`].filter(Boolean).join(' · ')}</span>
          </div>
          <span className="small muted">{c.xp} XP</span>
        </li>
      ))}
    </ul>
  );
}

function ChoreTiles({ rows, busy, onTap }) {
  return (
    <div className="pack-tiles">
      {rows.map(({ c, d, state, can, by }) => (
        <button key={c.id + d} className={`pack-tile ${state === 'ok' ? 'verified' : state === 'done' || state === 'taken' ? 'packed' : 'open'}`} disabled={!can || busy === c.id + d} onClick={() => onTap(c, d, state)} aria-label={`${c.name}, ${SAY[state]}`}>
          <span className="pack-emoji" aria-hidden="true">{c.emoji}</span>
          <span className="pack-name">{c.name}</span>
          {c.as_needed && <span className="small muted">If needed</span>}
          {state === 'taken' && <span className="small muted">{by || 'A brother'} did it</span>}
          {MARK[state] && <span className="pack-mark" aria-hidden="true">{MARK[state]}</span>}
        </button>
      ))}
    </div>
  );
}

// Chores the boys marked done that this parent can OK (last week).
export function choresWaiting(me, data) {
  if (!data.choresReady || !(me.role === 'parent' || me.role === 'coparent')) return [];
  return data.choreChecks.filter((k) => {
    if (k.ok_at) return false;
    const c = data.chores.find((x) => x.id === k.chore_id);
    return c && canApprove(me, c, k.on_date, data.pattern, data.overrides);
  });
}

// Everything waiting for this grown-up's OK: chores, and Dad's jobs.
export const waitingCount = (me, data) => choresWaiting(me, data).length + (me.role === 'parent' ? jobsWaiting(data.jobs).length : 0);

// Family tab, for Dad (and Mom once she has chores at her house): today's
// progress for each boy, chores waiting for an OK, and Dad's Edit chores.
export function ChoreInbox({ me, data, today, reload }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const isDad = me.role === 'parent';
  const kids = data.members.filter((m) => m.role === 'kid');
  const waiting = choresWaiting(me, data);
  const byChore = Object.fromEntries(data.chores.map((c) => [c.id, c]));
  const progress = kids.map((k) => ({ k, s: choreState(choresFor(data.chores, k.id, today, data.pattern, data.overrides), data.choreChecks, k.id, today) })).filter((x) => x.s.total);
  if (!isDad && !waiting.length && !progress.length) return null;

  async function ok(ids) {
    setBusy(ids.length > 1 ? 'all' : ids[0]);
    setError('');
    const res = await supabase.rpc('chore_ok', { p_ids: ids });
    setBusy('');
    if (res.error) setError(res.error.message);
    reload();
  }

  async function notDone(k) {
    setBusy(k.id);
    setError('');
    const res = await supabase.rpc('chore_done', { p_chore: k.chore_id, p_member: k.member_id, p_date: k.on_date, p_done: false });
    setBusy('');
    if (res.error) setError(res.error.message);
    reload();
  }

  const xp = waiting.reduce((n, k) => n + (byChore[k.chore_id]?.xp || 0), 0);
  return (
    <section id="loy-chores" className="card chores loy-anchor">
      <div className="row-between">
        <h2>Chores</h2>
        {isDad && <button className="link small" onClick={() => setEditing(true)}>Edit chores</button>}
      </div>
      {progress.length > 0
        ? progress.map(({ k, s }) => (
          <div key={k.id}>
            <div className="loy-point-row"><span style={{ color: k.color }}>{k.name}</span><span className="small muted">{s.finished} of {s.total} done today</span></div>
            {s.open.length > 0 && <p className="small muted">Still to do: {s.open.map((c) => `${c.emoji} ${c.name}`).join(', ')}</p>}
          </div>
        ))
        : <p className="muted small">No chores today.</p>}
      {waiting.length > 0 && (
        <>
          <p className="eyebrow">Waiting for your OK</p>
          <ul className="train-list">
            {waiting.map((k) => {
              const c = byChore[k.chore_id];
              const kid = kids.find((x) => x.id === k.member_id);
              return (
                <li key={k.id}>
                  <div className="train-body">
                    <span className="title">{c.emoji} {c.name}</span>
                    <span className="meta">{kid?.name}{k.on_date !== today ? ` · ${fmt(k.on_date)}` : ''} · {c.xp} XP</span>
                  </div>
                  <button className="link small muted" disabled={!!busy} onClick={() => notDone(k)}>Not done</button>
                  <button className="small primary" disabled={!!busy} onClick={() => ok([k.id])}>OK</button>
                </li>
              );
            })}
          </ul>
          {waiting.length > 1 && <button className="primary" disabled={busy === 'all'} onClick={() => ok(waiting.map((k) => k.id))}>{busy === 'all' ? 'Saving…' : `OK all ${waiting.length}, +${xp} XP`}</button>}
        </>
      )}
      {data.jobsReady && <JobsInbox me={me} data={data} kids={kids} reload={reload} />}
      {error && <p className="error">{error}</p>}
      {editing && <ChoreEditor kids={kids} chores={data.chores} daysOff={data.daysOffReady ? data.daysOff : null} today={today} onClose={() => setEditing(false)} reload={reload} />}
    </section>
  );
}

const blank = (kids) => ({ id: null, emoji: '✅', name: '', note: '', xp: 5, days: [0, 1, 2, 3, 4, 5, 6], part: 'evening', member_ids: kids.map((k) => k.id), mode: 'each', as_needed: false, houses: ['dad'], remind_at: '', remind_school_days: false });

// Dad's list of every chore: tap one to change it, or add a new one.
function ChoreEditor({ kids, chores, daysOff, today, onClose, reload }) {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const name = (id) => kids.find((k) => k.id === id)?.name || '?';
  const active = chores.filter((c) => c.active).sort((a, b) => a.sort - b.sort);
  const who = (c) => c.member_ids.length < 2 ? name(c.member_ids[0])
    : c.mode === 'rotate' ? `${c.member_ids.map(name).join(', ')} take turns (today: ${name(turnOf(c, today))})`
    : c.mode === 'first' ? `${c.member_ids.map(name).join(' or ')}, whoever's first`
    : c.member_ids.map(name).join(', ');

  async function remove(c) {
    if (!window.confirm(`Remove ${c.name}? XP already earned stays.`)) return;
    setBusy(c.id);
    setError('');
    const res = await supabase.from('chores').update({ active: false }).eq('id', c.id);
    setBusy('');
    if (res.error) return setError(res.error.message);
    reload();
  }

  function fromIdea(i) {
    const ids = kids.filter((k) => i.who.includes(k.slug)).map((k) => k.id);
    setForm({ ...blank(kids), emoji: i.emoji, name: i.name, xp: i.xp, days: i.days, part: i.part, member_ids: ids, mode: i.mode || 'each', as_needed: !!i.as_needed });
  }

  const ideas = CHORE_IDEAS.filter((i) => !active.some((c) => c.name.toLowerCase() === i.name.toLowerCase()));

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Chores" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2>{form ? (form.id ? 'Change chore' : 'New chore') : 'Chores'}</h2>
          <button className="link" onClick={form ? () => setForm(null) : onClose}>{form ? 'Back' : 'Close'}</button>
        </div>
        {form ? (
          <ChoreForm form={form} setForm={setForm} kids={kids} chores={chores} onSaved={() => { setForm(null); reload(); }} />
        ) : (
          <>
            <button className="primary" onClick={() => setForm(blank(kids))}>Add a chore</button>
            <ul className="train-list">
              {active.map((c) => (
                <li key={c.id}>
                  <button className="train-body link-row" onClick={() => setForm({ ...c, note: c.note || '', houses: housesOf(c), remind_at: (c.remind_at || '').slice(0, 5), remind_school_days: !!c.remind_school_days })}>
                    <span className="title">{c.emoji} {c.name}</span>
                    <span className="meta">{daysText(c.days)} · {PART_LABEL[c.part]}{c.as_needed ? ' · if needed' : ''}{c.remind_at ? ` · alert ${clock(c.remind_at)}${c.remind_school_days ? ' on school days' : ''}` : ''} · {c.xp} XP</span>
                    <span className="meta">{who(c)}{housesOf(c).includes('mom') ? ' · both houses' : ''}</span>
                  </button>
                  <button className="link small danger" disabled={busy === c.id} onClick={() => remove(c)}>Remove</button>
                </li>
              ))}
            </ul>
            {ideas.length > 0 && (
              <>
                <p className="eyebrow">Ideas (tap to add)</p>
                <div className="chips">
                  {ideas.map((i) => <button key={i.name} type="button" className="chip" onClick={() => fromIdea(i)}>{i.emoji} {i.name}</button>)}
                </div>
              </>
            )}
            {error && <p className="error">{error}</p>}
            <p className="muted small">Chores show on the boys' days at your house. Removing a chore keeps the XP already earned.</p>
            {daysOff && <DaysOff daysOff={daysOff} reload={reload} />}
          </>
        )}
      </div>
    </div>
  );
}

function ChoreForm({ form, setForm, kids, chores, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggle = (k, v) => setForm((f) => ({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] }));
  const dayKey = DAY_SETS.find(([, , d]) => d.join() === [...form.days].sort((a, b) => a - b).join())?.[0] || 'pick';

  async function save(e) {
    e.preventDefault();
    if (!form.member_ids.length) return setError('Pick at least one boy.');
    if (!form.days.length) return setError('Pick at least one day.');
    setBusy(true);
    setError('');
    const ordered = kids.map((k) => k.id).filter((id) => form.member_ids.includes(id));
    const row = {
      emoji: form.emoji.trim() || '✅',
      name: form.name.trim(),
      note: form.note.trim() || null,
      xp: Number(form.xp) || 5,
      days: [...form.days].sort((a, b) => a - b),
      part: form.part,
      member_ids: ordered,
      mode: ordered.length > 1 ? form.mode : 'each',
      as_needed: form.as_needed,
      houses: form.houses.length ? form.houses : ['dad'],
      remind_at: form.remind_at || null,
      remind_school_days: !!form.remind_at && form.remind_school_days,
    };
    const res = form.id
      ? await supabase.from('chores').update(row).eq('id', form.id)
      : await supabase.from('chores').insert({ ...row, sort: Math.max(0, ...chores.map((c) => c.sort || 0)) + 1 });
    setBusy(false);
    if (res.error) return setError(res.error.message);
    onSaved();
  }

  return (
    <form className="form" onSubmit={save}>
      <div className="pack-add">
        <label>Emoji<input value={form.emoji} onChange={(e) => set('emoji', e.target.value)} maxLength={8} /></label>
        <label>Chore<input value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={60} required /></label>
      </div>
      <label>Note (optional)<input value={form.note} onChange={(e) => set('note', e.target.value)} maxLength={80} /></label>
      <p className="eyebrow">XP</p>
      <div className="chips">
        {[5, 10, 15, 20].map((n) => <button key={n} type="button" className={Number(form.xp) === n ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => set('xp', n)}>{n}</button>)}
        <input className="xp-input" type="number" min={1} max={100} value={form.xp} onChange={(e) => set('xp', e.target.value)} aria-label="XP" />
      </div>
      <p className="eyebrow">Days</p>
      <div className="chips">
        {DAY_SETS.map(([k, l, d]) => <button key={k} type="button" className={dayKey === k ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => set('days', d)}>{l}</button>)}
      </div>
      <div className="chips">
        {DAY_SHORT.map((l, i) => <button key={l} type="button" className={form.days.includes(i) ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => toggle('days', i)}>{l}</button>)}
      </div>
      <p className="eyebrow">When</p>
      <div className="chips">
        {PARTS.map(([k, l]) => <button key={k} type="button" className={form.part === k ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => set('part', k)}>{l}</button>)}
      </div>
      <p className="eyebrow">Who</p>
      <div className="chips">
        {kids.map((k) => <button key={k.id} type="button" className={form.member_ids.includes(k.id) ? 'chip on' : 'chip'} style={{ '--c': k.color }} onClick={() => toggle('member_ids', k.id)}>{k.name}</button>)}
      </div>
      {form.member_ids.length > 1 && (
        <>
        <div className="chips">
          {MODES.map(([k, l]) => <button key={k} type="button" className={form.mode === k ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => set('mode', k)}>{l}</button>)}
        </div>
        {form.mode === 'first' && <p className="small muted">It shows for each of them. The first one to tap Done gets the XP and it clears for the others.</p>}
        </>
      )}
      <label className="check"><input type="checkbox" checked={form.as_needed} onChange={(e) => set('as_needed', e.target.checked)} /> Only if needed (doesn't count against them)</label>
      <label>Phone alert (optional)<input type="time" value={form.remind_at} onChange={(e) => set('remind_at', e.target.value)} /></label>
      {form.remind_at && <p className="small muted">At this time each day it's on his list, his phone gets an alert if it isn't done yet. He turns alerts on in the app on his phone. <button type="button" className="link small" onClick={() => set('remind_at', '')}>No alert</button></p>}
      {form.remind_at && <label className="check"><input type="checkbox" checked={!!form.remind_school_days} onChange={(e) => set('remind_school_days', e.target.checked)} /> Alert on school days only (Mon to Fri, not on days off)</label>}
      <label className="check"><input type="checkbox" checked={form.houses.includes('mom')} onChange={(e) => set('houses', e.target.checked ? ['dad', 'mom'] : ['dad'])} /> Mom's house too (Mom OKs it on her days)</label>
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy || !form.name.trim()}>{busy ? 'Saving…' : form.id ? 'Save' : 'Add chore'}</button>
    </form>
  );
}

// Jobs from Dad (supabase/012_chores_v2.sql) on a boy's tab: one-off jobs
// he can do. The first boy to tap Done gets it; Dad OKs it for the XP.
export function JobsCard({ person, me, data, today, reload }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const isMe = person.id === me.id;
  const isDad = me.role === 'parent';
  const list = jobsFor(data.jobs, person.id, today);
  if (!list.length) return null;

  async function tap(j) {
    const st = jobState(j);
    if (st === 'ok' && !isDad) return;
    if (st === 'ok' && !window.confirm(`Take back ${j.name}? The XP comes off.`)) return;
    setBusy(j.id);
    setError('');
    const res = isDad && st === 'done'
      ? await supabase.rpc('job_ok', { p_ids: [j.id] })
      : await supabase.rpc('job_done', { p_job: j.id, p_member: person.id, p_done: st === 'open' });
    setBusy('');
    if (res.error) setError(res.error.message);
    reload();
  }

  return (
    <section className="card chores" style={{ '--c': person.color }}>
      <h2>{isMe ? 'Jobs from Dad' : `Jobs for ${person.name}`}</h2>
      <ul className="train-list">
        {list.map((j) => {
          const st = jobState(j);
          const can = (isMe && st !== 'ok') || isDad;
          const others = j.member_ids.length > 1;
          return (
            <li key={j.id}>
              <button className={`pack-box ${st === 'ok' ? 'verified' : st === 'done' ? 'packed' : ''}`} disabled={!can || busy === j.id} onClick={() => tap(j)} aria-label={`${j.name}, ${SAY[st]}`}>{MARK[st]}</button>
              <div className="train-body">
                <span className="title">{j.emoji} {j.name}</span>
                <span className="meta">{[j.note, st === 'open' && others && "Whoever's first gets it", st === 'done' && 'Waiting for OK', st === 'ok' && 'OK\'d'].filter(Boolean).join(' · ')}</span>
              </div>
              <span className="small muted">{j.xp} XP</span>
            </li>
          );
        })}
      </ul>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

// Dad's side, inside the Family tab's Chores card: give a job, see the open
// ones, and OK the ones the boys did.
function JobsInbox({ me, data, kids, reload }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [giving, setGiving] = useState(false);
  if (me.role !== 'parent') return null;
  const name = (id) => kids.find((k) => k.id === id)?.name || '?';
  const open = data.jobs.filter((j) => !j.done_by);
  const waiting = jobsWaiting(data.jobs);

  async function run(id, call) {
    setBusy(id);
    setError('');
    const res = await call();
    setBusy('');
    if (res.error) setError(res.error.message);
    reload();
  }
  const ok = (ids) => run(ids.length > 1 ? 'all' : ids[0], () => supabase.rpc('job_ok', { p_ids: ids }));
  const notDone = (j) => run(j.id, () => supabase.rpc('job_done', { p_job: j.id, p_member: j.done_by, p_done: false }));
  const takeDown = (j) => window.confirm(`Take down ${j.name}?`) && run(j.id, () => supabase.rpc('job_remove', { p_job: j.id }));

  return (
    <>
      <div className="row-between">
        <p className="eyebrow">Jobs from you</p>
        <button className="link small" onClick={() => setGiving(true)}>Give a job</button>
      </div>
      {!open.length && !waiting.length && <p className="muted small">A one-off job with its own XP. It shows on their tabs right away.</p>}
      {(open.length > 0 || waiting.length > 0) && (
        <ul className="train-list">
          {waiting.map((j) => (
            <li key={j.id}>
              <div className="train-body">
                <span className="title">{j.emoji} {j.name}</span>
                <span className="meta">{name(j.done_by)} did it · {j.xp} XP</span>
              </div>
              <button className="link small muted" disabled={!!busy} onClick={() => notDone(j)}>Not done</button>
              <button className="small primary" disabled={!!busy} onClick={() => ok([j.id])}>OK</button>
            </li>
          ))}
          {open.map((j) => (
            <li key={j.id}>
              <div className="train-body">
                <span className="title">{j.emoji} {j.name}</span>
                <span className="meta">{j.member_ids.map(name).join(' or ')} · not done yet · {j.xp} XP</span>
              </div>
              <button className="link small danger" disabled={!!busy} onClick={() => takeDown(j)}>Take down</button>
            </li>
          ))}
        </ul>
      )}
      {waiting.length > 1 && <button className="primary" disabled={busy === 'all'} onClick={() => ok(waiting.map((j) => j.id))}>{busy === 'all' ? 'Saving…' : `OK all ${waiting.length} jobs`}</button>}
      {error && <p className="error">{error}</p>}
      {giving && <JobForm kids={kids} onClose={() => setGiving(false)} onSaved={() => { setGiving(false); reload(); }} />}
    </>
  );
}

const JOB_XP = [10, 20, 30, 50];

function JobForm({ kids, onClose, onSaved }) {
  const big = kids.filter((k) => k.slug !== 'brooks').map((k) => k.id);
  const [form, setForm] = useState({ emoji: '⭐', name: '', note: '', xp: 20, member_ids: big.length ? big : kids.map((k) => k.id) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggle = (id) => set('member_ids', form.member_ids.includes(id) ? form.member_ids.filter((x) => x !== id) : [...form.member_ids, id]);

  async function save(e) {
    e.preventDefault();
    if (!form.member_ids.length) return setError('Pick at least one boy.');
    setBusy(true);
    setError('');
    const res = await supabase.from('jobs').insert({
      emoji: form.emoji.trim() || '⭐',
      name: form.name.trim(),
      note: form.note.trim() || null,
      xp: Math.min(200, Math.max(1, Number(form.xp) || 20)),
      member_ids: kids.map((k) => k.id).filter((id) => form.member_ids.includes(id)),
    });
    setBusy(false);
    if (res.error) return setError(res.error.message);
    // Send the phone alert now rather than at the next 5-minute check.
    supabase.functions.invoke('family-reminders', { body: {} }).catch(() => {});
    onSaved();
  }

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Give a job" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2>Give a job</h2>
          <button className="link" onClick={onClose}>Close</button>
        </div>
        <form className="form" onSubmit={save}>
          <div className="pack-add">
            <label>Emoji<input value={form.emoji} onChange={(e) => set('emoji', e.target.value)} maxLength={8} /></label>
            <label>Job<input value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={80} required placeholder="Unload the groceries" /></label>
          </div>
          <label>Note (optional)<input value={form.note} onChange={(e) => set('note', e.target.value)} maxLength={160} /></label>
          <p className="eyebrow">XP</p>
          <div className="chips">
            {JOB_XP.map((n) => <button key={n} type="button" className={Number(form.xp) === n ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => set('xp', n)}>{n}</button>)}
            <input className="xp-input" type="number" min={1} max={200} value={form.xp} onChange={(e) => set('xp', e.target.value)} aria-label="XP" />
          </div>
          <p className="eyebrow">Who can do it</p>
          <div className="chips">
            {kids.map((k) => <button key={k.id} type="button" className={form.member_ids.includes(k.id) ? 'chip on' : 'chip'} style={{ '--c': k.color }} onClick={() => toggle(k.id)}>{k.name}</button>)}
          </div>
          {form.member_ids.length > 1 && <p className="small muted">It shows for each of them. The first one to tap Done gets it, and you OK it for the XP.</p>}
          <p className="small muted">Boys with alerts on get one on their phone.</p>
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy || !form.name.trim()}>{busy ? 'Saving…' : 'Give the job'}</button>
        </form>
      </div>
    </div>
  );
}

// School days off (supabase/013_school_day_alerts.sql). Alerts set to
// "school days only" skip these days and weekends.
function DaysOff({ daysOff, reload }) {
  const [form, setForm] = useState({ from: '', to: '', note: '' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const runs = dayOffRuns(daysOff);
  const span = (r) => (r.from === r.to ? fmt(r.from) : `${fmt(r.from)} to ${fmt(r.to)}`);

  async function add(e) {
    e.preventDefault();
    const to = form.to || form.from;
    if (!form.from || to < form.from) return setError('Pick the first day, and a last day on or after it.');
    const rows = [];
    for (let d = form.from; d <= to && rows.length < 60; d = addDays(d, 1)) rows.push({ day: d, note: form.note.trim() || null });
    setBusy('add');
    setError('');
    const res = await supabase.from('no_school_days').upsert(rows, { onConflict: 'day', ignoreDuplicates: true });
    setBusy('');
    if (res.error) return setError(res.error.message);
    setForm({ from: '', to: '', note: '' });
    reload();
  }

  async function remove(r) {
    setBusy(r.from);
    setError('');
    const res = await supabase.from('no_school_days').delete().gte('day', r.from).lte('day', r.to);
    setBusy('');
    if (res.error) return setError(res.error.message);
    reload();
  }

  return (
    <>
      <p className="eyebrow">School days off</p>
      <p className="muted small">Alerts set to school days only skip weekends and these days.</p>
      {runs.length > 0 && (
        <ul className="train-list">
          {runs.map((r) => (
            <li key={r.from}>
              <div className="train-body">
                <span className="title">{r.note || 'No school'}</span>
                <span className="meta">{span(r)}</span>
              </div>
              <button className="link small danger" disabled={!!busy} onClick={() => remove(r)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <form className="form" onSubmit={add}>
        <div className="pack-add">
          <label>First day<input type="date" value={form.from} onChange={(e) => setForm((f) => ({ ...f, from: e.target.value }))} /></label>
          <label>Last day<input type="date" value={form.to} onChange={(e) => setForm((f) => ({ ...f, to: e.target.value }))} /></label>
        </div>
        <label>What it is (optional)<input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} maxLength={60} placeholder="Spring break" /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy === 'add' || !form.from}>{busy === 'add' ? 'Saving…' : 'Add days off'}</button>
      </form>
    </>
  );
}
