'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase.mjs';
import { addDays, fmt } from '@/lib/dates.mjs';
import { PARTS, PART_LABEL, DAY_SETS, DAY_SHORT, CHORE_IDEAS, daysText, choresFor, choreState, nextChoreDay, canApprove, housesOf, turnOf } from '@/lib/chores.mjs';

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
  const leftOpen = left.filter((c) => ys.state[c.id] !== 'ok');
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
    const can = (isMe && state !== 'ok') || grown;
    return { c, d, state, can };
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

const MARK = { open: '', done: '✓', ok: '⭐' };

// "07:00:00" -> "7:00 AM"
export function clock(t) {
  const [h, m] = String(t).split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

// Does this person have a chore with a phone alert?
export const hasReminders = (me, data) => (data.chores || []).some((c) => c.active && c.remind_at && c.member_ids.includes(me.id));
const SAY = { open: 'not done yet', done: 'done, waiting for OK', ok: 'OK\'d' };

function ChoreRows({ rows, busy, onTap }) {
  return (
    <ul className="train-list">
      {rows.map(({ c, d, state, can }) => (
        <li key={c.id + d}>
          <button className={`pack-box ${state === 'ok' ? 'verified' : state === 'done' ? 'packed' : ''}`} disabled={!can || busy === c.id + d} onClick={() => onTap(c, d, state)} aria-label={`${c.name}, ${SAY[state]}`}>{MARK[state]}</button>
          <div className="train-body">
            <span className="title">{c.emoji} {c.name}</span>
            <span className="meta">{[c.as_needed && 'If needed', c.note, c.remind_at && state === 'open' && `Alert at ${clock(c.remind_at)}`, state === 'done' && 'Waiting for OK'].filter(Boolean).join(' · ')}</span>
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
      {rows.map(({ c, d, state, can }) => (
        <button key={c.id + d} className={`pack-tile ${state === 'ok' ? 'verified' : state === 'done' ? 'packed' : 'open'}`} disabled={!can || busy === c.id + d} onClick={() => onTap(c, d, state)} aria-label={`${c.name}, ${SAY[state]}`}>
          <span className="pack-emoji" aria-hidden="true">{c.emoji}</span>
          <span className="pack-name">{c.name}</span>
          {c.as_needed && <span className="small muted">If needed</span>}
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
        ? progress.map(({ k, s }) => <div key={k.id} className="loy-point-row"><span style={{ color: k.color }}>{k.name}</span><span className="small muted">{s.finished} of {s.total} done today</span></div>)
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
      {error && <p className="error">{error}</p>}
      {editing && <ChoreEditor kids={kids} chores={data.chores} today={today} onClose={() => setEditing(false)} reload={reload} />}
    </section>
  );
}

const blank = (kids) => ({ id: null, emoji: '✅', name: '', note: '', xp: 5, days: [0, 1, 2, 3, 4, 5, 6], part: 'evening', member_ids: kids.map((k) => k.id), mode: 'each', as_needed: false, houses: ['dad'], remind_at: '' });

// Dad's list of every chore: tap one to change it, or add a new one.
function ChoreEditor({ kids, chores, today, onClose, reload }) {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const name = (id) => kids.find((k) => k.id === id)?.name || '?';
  const active = chores.filter((c) => c.active).sort((a, b) => a.sort - b.sort);
  const who = (c) => c.mode === 'rotate' && c.member_ids.length > 1
    ? `${c.member_ids.map(name).join(', ')} take turns (today: ${name(turnOf(c, today))})`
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
                  <button className="train-body link-row" onClick={() => setForm({ ...c, note: c.note || '', houses: housesOf(c), remind_at: (c.remind_at || '').slice(0, 5) })}>
                    <span className="title">{c.emoji} {c.name}</span>
                    <span className="meta">{daysText(c.days)} · {PART_LABEL[c.part]}{c.as_needed ? ' · if needed' : ''}{c.remind_at ? ` · alert ${clock(c.remind_at)}` : ''} · {c.xp} XP</span>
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
        <div className="chips">
          <button type="button" className={form.mode === 'each' ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => set('mode', 'each')}>Each of them</button>
          <button type="button" className={form.mode === 'rotate' ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => set('mode', 'rotate')}>Take turns, one a day</button>
        </div>
      )}
      <label className="check"><input type="checkbox" checked={form.as_needed} onChange={(e) => set('as_needed', e.target.checked)} /> Only if needed (doesn't count against them)</label>
      <label>Phone alert (optional)<input type="time" value={form.remind_at} onChange={(e) => set('remind_at', e.target.value)} /></label>
      {form.remind_at && <p className="small muted">At this time each day it's on his list, his phone gets an alert if it isn't done yet. He turns alerts on in the app on his phone. <button type="button" className="link small" onClick={() => set('remind_at', '')}>No alert</button></p>}
      <label className="check"><input type="checkbox" checked={form.houses.includes('mom')} onChange={(e) => set('houses', e.target.checked ? ['dad', 'mom'] : ['dad'])} /> Mom's house too (Mom OKs it on her days)</label>
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy || !form.name.trim()}>{busy ? 'Saving…' : form.id ? 'Save' : 'Add chore'}</button>
    </form>
  );
}
