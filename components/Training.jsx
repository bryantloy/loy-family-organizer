'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase.mjs';
import { addDays, fmt } from '@/lib/dates.mjs';
import { EFFORTS, SPORT_EMOJI, drillsFor, isRunner, thisWeek, badges, entryText, byNewest } from '@/lib/training.mjs';
import { PRACTICE_FUNDAMENTALS, PRACTICE_AGILITY, COACH_DRILLS } from '@/lib/training-data.mjs';

// Training, replacing the old Loy Training Club app. Rows live online in
// family.training_log: a boy sees and logs his own; Dad and Mom see and log
// for every boy (row-level security in supabase/007_training.sql).

function dayLabel(iso, today) {
  if (iso === today) return 'Today';
  if (iso === addDays(today, -1)) return 'Yesterday';
  return fmt(iso);
}

export function TrainingCard({ person, rows, ready, today, isMe, reload }) {
  const [sheet, setSheet] = useState(null); // 'run' | 'drills' | 'checkin'
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState('');

  if (!ready) {
    return (
      <section className="card">
        <h2>Training</h2>
        <p className="muted small">Runs and drills show here once the training setup SQL has been run in Supabase.</p>
      </section>
    );
  }

  const mine = rows.filter((r) => r.member_id === person.id).sort(byNewest);
  const wk = thisWeek(mine, today);
  const runner = isRunner(person.slug);
  const shown = showAll ? mine.slice(0, 30) : mine.slice(0, 5);

  async function remove(r) {
    if (!confirm('Remove this entry?')) return;
    setError('');
    const res = await supabase.from('training_log').delete().eq('id', r.id);
    if (res.error) setError(res.error.message);
    reload();
  }

  const done = () => { setSheet(null); reload(); };

  return (
    <section className="card training" style={{ '--c': person.color }}>
      <div className="row-between">
        <h2>Training</h2>
        <span className="muted small">This week: {wk.sessions} {wk.sessions === 1 ? 'session' : 'sessions'}{runner && wk.miles ? ` · ${wk.miles} mi` : ''}</span>
      </div>
      <div className="train-actions">
        {runner && <button className="primary" onClick={() => setSheet('run')}>🏃 Log a run</button>}
        <button className={runner ? '' : 'primary'} onClick={() => setSheet('drills')}>🎯 {runner ? 'Drills' : 'Pick a drill'}</button>
        <button onClick={() => setSheet('checkin')}>💬 How I feel</button>
      </div>
      {mine.length === 0 ? (
        <p className="muted small">Nothing logged yet. {isMe ? 'Your next session can be the first!' : ''}</p>
      ) : (
        <ul className="train-list">
          {shown.map((r) => {
            const t = entryText(r);
            return (
              <li key={r.id}>
                <div className="train-body">
                  <span className="title">{t.title}</span>
                  <span className="meta">{dayLabel(r.on_date, today)}{t.meta ? ` · ${t.meta}` : ''}</span>
                </div>
                <button className="link small muted" onClick={() => remove(r)} aria-label="Remove">Remove</button>
              </li>
            );
          })}
        </ul>
      )}
      {mine.length > 5 && <button className="link small" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Show less' : `Show more (${Math.min(mine.length, 30)})`}</button>}
      <p className="badges small">{badges(mine).map((b) => <span key={b.name} className={b.got ? 'badge got' : 'badge'}>{b.got ? b.emoji : '🔒'} {b.name}</span>)}</p>
      {error && <p className="error">{error}</p>}
      {sheet === 'run' && <RunSheet person={person} today={today} onClose={() => setSheet(null)} onSaved={done} />}
      {sheet === 'drills' && <DrillSheet person={person} today={today} onClose={() => setSheet(null)} onSaved={done} />}
      {sheet === 'checkin' && <CheckinSheet person={person} today={today} onClose={() => setSheet(null)} onSaved={done} />}
    </section>
  );
}

async function insert(row) {
  const res = await supabase.from('training_log').insert(row);
  return res.error ? res.error.message : '';
}

function RunSheet({ person, today, onClose, onSaved }) {
  const [f, setF] = useState({ on_date: today, miles: '', minutes: '', effort: 'easy', notes: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const err = await insert({ member_id: person.id, kind: 'run', on_date: f.on_date, miles: Number(f.miles), minutes: Number(f.minutes), effort: f.effort, notes: f.notes.trim() || null });
    setBusy(false);
    if (err) return setError(err);
    onSaved();
  }
  return (
    <Sheet title="Log a run" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <div className="two">
          <label>Miles<input type="number" inputMode="decimal" min="0.1" max="30" step="0.01" value={f.miles} onChange={set('miles')} placeholder="2.5" required autoFocus /></label>
          <label>Minutes<input type="number" inputMode="decimal" min="1" max="360" step="0.1" value={f.minutes} onChange={set('minutes')} placeholder="24" required /></label>
        </div>
        <div className="chips">
          {EFFORTS.map(([k, l]) => (
            <button type="button" key={k} className={f.effort === k ? 'chip on' : 'chip'} onClick={() => setF((x) => ({ ...x, effort: k }))}>{l}</button>
          ))}
        </div>
        <label>Date<input type="date" value={f.on_date} max={today} onChange={set('on_date')} required /></label>
        <label>Notes (optional)<input value={f.notes} onChange={set('notes')} maxLength={180} placeholder="What felt good today?" /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save run'}</button>
      </form>
    </Sheet>
  );
}

function DrillSheet({ person, today, onClose, onSaved }) {
  const list = drillsFor(person.slug);
  const sports = [...new Set(list.map((d) => d.sport))];
  const [sport, setSport] = useState('All');
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const shown = list.filter((d) => sport === 'All' || d.sport === sport);

  async function did(d) {
    setBusy(true);
    const err = await insert({ member_id: person.id, kind: 'drill', on_date: today, drill_id: d.id, drill_name: d.name, sport: d.sport });
    setBusy(false);
    if (err) return setError(err);
    onSaved();
  }

  if (open) {
    return (
      <Sheet title={`${open.emoji} ${open.name}`} onClose={onClose}>
        <p className="muted small">{open.sport} · {open.mins} min · {open.desc}</p>
        <ol className="steps">{open.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        {error && <p className="error">{error}</p>}
        <div className="row-between">
          <button className="link" onClick={() => setOpen(null)}>Back</button>
          <button className="primary" disabled={busy} onClick={() => did(open)}>{busy ? 'Saving…' : 'I did it'}</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={`${person.name}'s drills`} onClose={onClose}>
      {sports.length > 1 && (
        <div className="chips">
          {['All', ...sports].map((s) => <button key={s} className={sport === s ? 'chip on' : 'chip'} onClick={() => setSport(s)}>{s === 'All' ? 'All' : `${SPORT_EMOJI[s] || ''} ${s}`}</button>)}
        </div>
      )}
      <ul className="drill-list">
        {shown.map((d) => (
          <li key={d.id}>
            <button className="drill" onClick={() => setOpen(d)}>
              <span className="drill-emoji" aria-hidden="true">{d.emoji}</span>
              <span className="drill-body">
                <span className="title">{d.name}</span>
                <span className="meta">{d.mins} min · {d.desc}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function Scale({ label, value, onChange, low, high }) {
  return (
    <div className="scale">
      <p className="small">{label}</p>
      <div className="scale-row">
        {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} className={value === n ? 'chip on' : 'chip'} onClick={() => onChange(n)} aria-label={`${label} ${n}`}>{n}</button>)}
      </div>
      <p className="muted small scale-ends"><span>{low}</span><span>{high}</span></p>
    </div>
  );
}

function CheckinSheet({ person, today, onClose, onSaved }) {
  const [energy, setEnergy] = useState(0);
  const [soreness, setSoreness] = useState(0);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(e) {
    e.preventDefault();
    if (!energy || !soreness) return setError('Pick a number for both.');
    setBusy(true);
    const err = await insert({ member_id: person.id, kind: 'checkin', on_date: today, energy, soreness, notes: notes.trim() || null });
    setBusy(false);
    if (err) return setError(err);
    onSaved();
  }
  return (
    <Sheet title="How do you feel?" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <Scale label="Energy" value={energy} onChange={setEnergy} low="Tired" high="Great" />
        <Scale label="Soreness" value={soreness} onChange={setSoreness} low="None" high="Very sore" />
        <label>Anything else? (optional)<input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={180} /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
    </Sheet>
  );
}

// Dad's tab: each boy's week at a glance.
export function TrainingSummary({ kids, rows, ready, today }) {
  if (!ready || !kids.length) return null;
  return (
    <section className="card">
      <h2>Boys' training this week</h2>
      <ul className="train-list">
        {kids.map((k) => {
          const mine = rows.filter((r) => r.member_id === k.id);
          const wk = thisWeek(mine, today);
          const last = mine.filter((r) => r.kind === 'checkin').sort(byNewest)[0];
          return (
            <li key={k.id}>
              <div className="train-body">
                <span className="title"><span className="who-chip" style={{ '--c': k.color }}>{k.name}</span></span>
                <span className="meta">
                  {wk.runs} {wk.runs === 1 ? 'run' : 'runs'}{wk.miles ? ` (${wk.miles} mi)` : ''} · {wk.drills} {wk.drills === 1 ? 'drill' : 'drills'}
                  {last ? ` · felt ${last.energy}/5 energy, ${last.soreness}/5 sore ${dayLabel(last.on_date, today).toLowerCase()}` : ''}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Dad's tab, under Broncos: the 60-minute 8U practice plans and coach drills.
export function PracticeCard({ color }) {
  const [style, setStyle] = useState('fundamentals');
  const [drills, setDrills] = useState(false);
  const plan = style === 'agility' ? PRACTICE_AGILITY : PRACTICE_FUNDAMENTALS;
  let t = 0;
  return (
    <section className="card" style={{ '--c': color }}>
      <h2>8U practice plan</h2>
      <div className="chips">
        <button className={style === 'fundamentals' ? 'chip on' : 'chip'} onClick={() => setStyle('fundamentals')}>Fundamentals</button>
        <button className={style === 'agility' ? 'chip on' : 'chip'} onClick={() => setStyle('agility')}>Agility + evasion</button>
      </div>
      <ul className="train-list">
        {plan.map((p) => {
          const start = t;
          t += p.min;
          return (
            <li key={p.name}>
              <div className="train-body">
                <span className="title">{start}–{t} min · {p.name}</span>
                <span className="meta">{p.detail}</span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="muted small">Belts, cones, junior footballs, water. No tackling or blocking.</p>
      <button className="link small" onClick={() => setDrills((v) => !v)}>{drills ? 'Hide coach drills' : `Coach drills (${COACH_DRILLS.length})`}</button>
      {drills && (
        <ul className="train-list">
          {COACH_DRILLS.map((d) => (
            <li key={d.name}>
              <details className="coach-drill">
                <summary><span className="title">{d.name}</span> <span className="muted small">{d.tag}</span></summary>
                <p className="small">{d.how}</p>
                <p className="muted small">Coach cue: {d.cue}</p>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Sheet({ title, onClose, children }) {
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
