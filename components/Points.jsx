'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase.mjs';
import { fmt } from '@/lib/dates.mjs';
import { rewardDays, shortBy, STATUS_TEXT } from '@/lib/points.mjs';

// Points and rewards (supabase/008_points.sql). The bank is worked out in the
// database from training and Dad's bonuses; a boy asks for a reward, the
// points are held, Dad approves or declines. Only Dad approves, gives
// bonuses and changes prices. Mom sees every boy's points.

// Boy's tab.
export function PointsCard({ person, isMe, bank, rewards, requests, bonuses, data, today, reload }) {
  const [asking, setAsking] = useState(null);
  const [error, setError] = useState('');
  const b = bank || { available: 0, held: 0, this_week: 0 };
  const mine = requests.filter((r) => r.member_id === person.id);
  const waiting = mine.filter((r) => r.status === 'pending');
  const recent = [
    ...mine.filter((r) => r.status === 'approved' || r.status === 'declined').map((r) => ({ key: r.id, at: r.decided_at || r.created_at, text: `${r.emoji} ${r.name}${r.wanted_on ? ` · ${fmt(r.wanted_on)}` : ''}`, right: r.status === 'approved' ? `−${r.cost}` : STATUS_TEXT.declined })),
    ...bonuses.filter((x) => x.member_id === person.id).map((x) => ({ key: x.id, at: x.created_at, text: `⭐ ${x.reason}`, right: `${x.points > 0 ? '+' : ''}${x.points}` })),
  ].sort((a, c) => String(c.at).localeCompare(String(a.at))).slice(0, 4);

  async function cancel(r) {
    setError('');
    const res = await supabase.rpc('reward_cancel', { p_id: r.id });
    if (res.error) setError(res.error.message);
    reload();
  }

  return (
    <section className="card points" style={{ '--c': person.color }}>
      <div className="row-between">
        <h2>Points</h2>
        {b.this_week > 0 && <span className="muted small">+{b.this_week} this week</span>}
      </div>
      <p className="points-big">{b.available}<span className="small muted"> to spend{b.held ? ` · ${b.held} waiting on Dad` : ''}</span></p>
      <p className="muted small">Drills are 20 (two a day), a run is 30 (one a day).</p>
      <ul className="train-list">
        {rewards.map((r) => {
          const short = shortBy(b, r);
          const pending = waiting.some((w) => w.reward_id === r.id);
          return (
            <li key={r.id}>
              <div className="train-body">
                <span className="title">{r.emoji} {r.name}</span>
                <span className="meta">{r.cost} points{r.pick === 'dad_saturday' ? ' · a Saturday at Dad\'s' : r.pick === 'dad_night' ? ' · a night at Dad\'s' : ''}</span>
              </div>
              {isMe && (pending ? <span className="muted small">Asked</span> : short ? <span className="muted small">{short} more</span> : <button className="small primary" onClick={() => setAsking(r)}>Ask</button>)}
            </li>
          );
        })}
      </ul>
      {waiting.length > 0 && (
        <>
          <p className="eyebrow">Waiting for Dad</p>
          <ul className="train-list">
            {waiting.map((r) => (
              <li key={r.id}>
                <div className="train-body"><span className="title">{r.emoji} {r.name}</span><span className="meta">{r.wanted_on ? fmt(r.wanted_on) : ''}{r.note ? ` · ${r.note}` : ''}</span></div>
                {isMe && <button className="link small muted" onClick={() => cancel(r)}>Never mind</button>}
              </li>
            ))}
          </ul>
        </>
      )}
      {recent.length > 0 && (
        <ul className="train-list">
          {recent.map((x) => <li key={x.key}><div className="train-body"><span className="meta">{x.text}</span></div><span className="small muted">{x.right}</span></li>)}
        </ul>
      )}
      {error && <p className="error">{error}</p>}
      {asking && <AskSheet reward={asking} data={data} today={today} onClose={() => setAsking(null)} onSaved={() => { setAsking(null); reload(); }} />}
    </section>
  );
}

function AskSheet({ reward, data, today, onClose, onSaved }) {
  const days = rewardDays(reward, today, data.pattern, data.overrides);
  const [day, setDay] = useState(days[0] || null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await supabase.rpc('reward_ask', { p_reward: reward.id, p_on: day, p_note: note.trim() || null });
    setBusy(false);
    if (res.error) return setError(res.error.message);
    onSaved();
  }
  const needsDay = reward.pick !== 'none';
  return (
    <Sheet title={`${reward.emoji} ${reward.name}`} onClose={onClose}>
      <form className="form" onSubmit={send}>
        {needsDay && (
          <>
            <p className="small">Which {reward.pick === 'dad_saturday' ? 'Saturday' : 'night'}?</p>
            {days.length ? (
              <div className="chips">
                {days.slice(0, 12).map((d) => <button type="button" key={d} className={day === d ? 'chip on' : 'chip'} onClick={() => setDay(d)}>{d === today ? 'Tonight' : fmt(d)}</button>)}
              </div>
            ) : <p className="muted small">No {reward.pick === 'dad_saturday' ? 'Saturdays' : 'nights'} at Dad's in the next 5 weeks.</p>}
          </>
        )}
        <label>{reward.id === 'dinner' ? 'What do you want?' : 'Your idea'} (optional)<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} /></label>
        <p className="muted small">{reward.cost} points are held until Dad says yes. If he says no, you get them back.</p>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy || (needsDay && !day)}>{busy ? 'Sending…' : 'Ask Dad'}</button>
      </form>
    </Sheet>
  );
}

// Family tab, Dad only: asks waiting for him.
export function RewardInbox({ requests, byId, reload }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const waiting = requests.filter((r) => r.status === 'pending');
  if (!waiting.length) return null;
  async function decide(r, yes) {
    setBusy(r.id);
    setError('');
    const res = await supabase.rpc('reward_decide', { p_id: r.id, p_approve: yes });
    setBusy('');
    if (res.error) setError(res.error.message);
    reload();
  }
  return (
    <section className="card changes">
      <h2>Reward {waiting.length === 1 ? 'ask' : 'asks'}</h2>
      <ul className="train-list">
        {waiting.map((r) => {
          const k = byId[r.member_id];
          return (
            <li key={r.id}>
              <div className="train-body">
                <span className="title">{k && <span className="who-chip" style={{ '--c': k.color }}>{k.name}</span>} {r.emoji} {r.name}</span>
                <span className="meta">{r.wanted_on ? fmt(r.wanted_on) : ''} · {r.cost} points{r.note ? ` · “${r.note}”` : ''}</span>
              </div>
              <div className="parcel-actions">
                <button className="small primary" disabled={busy === r.id} onClick={() => decide(r, true)}>Yes</button>
                <button className="link small muted" disabled={busy === r.id} onClick={() => decide(r, false)}>No</button>
              </div>
            </li>
          );
        })}
      </ul>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

// Dad's own tab: every boy's points, bonuses and prices.
export function PointsAdmin({ kids, banks, rewards, ready, reload, color }) {
  const [sheet, setSheet] = useState(null); // 'bonus' | 'prices'
  if (!ready) {
    return (
      <section className="card">
        <h2>Points</h2>
        <p className="muted small">Points and rewards show here once the points setup SQL has been run in Supabase.</p>
      </section>
    );
  }
  return (
    <section className="card" style={{ '--c': color }}>
      <div className="row-between">
        <h2>Points</h2>
        <span>
          <button className="link small" onClick={() => setSheet('bonus')}>Give points</button>
          {' · '}
          <button className="link small" onClick={() => setSheet('prices')}>Prices</button>
        </span>
      </div>
      <ul className="train-list">
        {kids.map((k) => {
          const b = banks.find((x) => x.member_id === k.id) || { available: 0, this_week: 0, held: 0 };
          return (
            <li key={k.id}>
              <div className="train-body"><span className="title"><span className="who-chip" style={{ '--c': k.color }}>{k.name}</span></span></div>
              <span className="small"><strong>{b.available}</strong> <span className="muted">to spend{b.this_week ? ` · +${b.this_week} this week` : ''}</span></span>
            </li>
          );
        })}
      </ul>
      {sheet === 'bonus' && <BonusSheet kids={kids} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); reload(); }} />}
      {sheet === 'prices' && <PricesSheet rewards={rewards} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); reload(); }} />}
    </section>
  );
}

function BonusSheet({ kids, onClose, onSaved }) {
  const [who, setWho] = useState(kids[0]?.id);
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const res = await supabase.from('point_bonuses').insert({ member_id: who, points: Number(points), reason: reason.trim() });
    setBusy(false);
    if (res.error) return setError(res.error.message);
    onSaved();
  }
  return (
    <Sheet title="Give points" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <div className="chips">
          {kids.map((k) => <button type="button" key={k.id} className={who === k.id ? 'chip on' : 'chip'} style={{ '--c': k.color }} onClick={() => setWho(k.id)}>{k.name}</button>)}
        </div>
        <div className="chips">
          {[10, 25, 50].map((n) => <button type="button" key={n} className={Number(points) === n ? 'chip on' : 'chip'} onClick={() => setPoints(String(n))}>+{n}</button>)}
        </div>
        <label>Points (use a minus to take some back)<input type="number" inputMode="numeric" min="-500" max="500" step="1" value={points} onChange={(e) => setPoints(e.target.value)} required /></label>
        <label>For<input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={80} placeholder="Great math test" required /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy || !Number(points)}>{busy ? 'Saving…' : 'Give points'}</button>
      </form>
    </Sheet>
  );
}

function PricesSheet({ rewards, onClose, onSaved }) {
  const [costs, setCosts] = useState(Object.fromEntries(rewards.map((r) => [r.id, String(r.cost)])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    for (const r of rewards) {
      const n = Number(costs[r.id]);
      if (n !== r.cost) {
        const res = await supabase.from('rewards').update({ cost: n }).eq('id', r.id);
        if (res.error) { setBusy(false); return setError(res.error.message); }
      }
    }
    setBusy(false);
    onSaved();
  }
  return (
    <Sheet title="Prices" onClose={onClose}>
      <form className="form" onSubmit={save}>
        {rewards.map((r) => (
          <label key={r.id}>{r.emoji} {r.name}<input type="number" inputMode="numeric" min="1" max="5000" value={costs[r.id]} onChange={(e) => setCosts((c) => ({ ...c, [r.id]: e.target.value }))} required /></label>
        ))}
        <p className="muted small">Asks already sent keep the price they were sent at.</p>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
    </Sheet>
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
