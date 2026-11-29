'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase.mjs';
import { fmt } from '@/lib/dates.mjs';
import { HOUSES } from '@/lib/custody.mjs';
import { PACKING_XP, CATEGORIES, CATEGORY_LABEL, packingSwitch, listFor, packingState } from '@/lib/packing.mjs';

// Switch-day packing lists (supabase/009_packing.sql). Each boy ticks what
// he's packed for the next switch between houses. Dad or Mom checks the bag
// and taps "Looks good", and each checked item earns XP once. Dad and Mom
// change the lists. Brooks gets big picture tiles.
const SIMPLE = ['brooks'];

const houseName = (h) => (h === 'travel' ? 'the trip' : `${HOUSES[h]?.label || ''} house`);

export function PackingCard({ person, me, data, today, reload }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const grown = me.role === 'parent' || me.role === 'coparent';
  const isMe = person.id === me.id;
  const simple = SIMPLE.includes(person.slug);
  const sw = packingSwitch(today, data.pattern, data.overrides);

  if (!sw) {
    return (
      <section className="card packing">
        <h2>{isMe ? 'My packing list' : `${person.name}'s packing list`}</h2>
        <p className="muted small">No switch between houses in the next two weeks.</p>
      </section>
    );
  }

  const list = listFor(data.packItems, person.id, sw.date);
  const s = packingState(list, data.packChecks, sw.date);
  const canTick = isMe || grown;
  const when = sw.date === today ? 'today' : sw.past ? `${fmt(sw.date)} (yesterday)` : fmt(sw.date);

  async function tick(item) {
    const st = s.state[item.id];
    if (!canTick || (st === 'verified' && !grown)) return;
    setBusy(item.id);
    setError('');
    const res = await supabase.rpc('packing_check', { p_item: item.id, p_switch: sw.date, p_packed: st === 'open' });
    setBusy('');
    if (res.error) setError(res.error.message);
    reload();
  }

  async function verify() {
    setBusy('verify');
    setError('');
    const res = await supabase.rpc('packing_verify', { p_member: person.id, p_switch: sw.date });
    setBusy('');
    if (res.error) setError(res.error.message);
    reload();
  }

  const mark = (st) => (st === 'verified' ? '⭐' : st === 'packed' ? '✓' : '');
  const label = (st) => (st === 'verified' ? 'checked by a parent' : st === 'packed' ? 'packed' : 'not packed yet');
  const allDone = s.total > 0 && s.verified === s.total;

  return (
    <section className={`card packing${simple ? ' simple' : ''}`} style={{ '--c': person.color }}>
      <div className="row-between">
        <h2>{isMe ? (simple ? 'Pack your bag!' : 'My packing list') : `${person.name}'s packing list`}</h2>
        {grown && <button className="link small" onClick={() => setEditing(true)}>Edit list</button>}
      </div>
      <p className="small">For {houseName(sw.house)} · {when}</p>
      {s.total > 0 && (
        <div className="pack-progress" aria-label={`${s.packed} of ${s.total} packed`}>
          <span style={{ width: `${Math.round((s.packed / s.total) * 100)}%` }} />
        </div>
      )}
      <p className="muted small">
        {s.packed} of {s.total} packed{s.verified ? ` · ${s.verified} checked` : ''}
        {' · '}{PACKING_XP} XP for each item {grown ? 'you check' : 'Dad or Mom checks'}
      </p>

      {!list.length && <p className="muted small">Nothing on the list yet.{grown ? ' Tap Edit list to add items.' : ''}</p>}

      {simple ? (
        <div className="pack-tiles">
          {list.map((item) => {
            const st = s.state[item.id];
            return (
              <button key={item.id} className={`pack-tile ${st}`} disabled={!canTick || busy === item.id || (st === 'verified' && !grown)} onClick={() => tick(item)} aria-label={`${item.name}, ${label(st)}`}>
                <span className="pack-emoji" aria-hidden="true">{item.emoji}</span>
                <span className="pack-name">{item.name}</span>
                {mark(st) && <span className="pack-mark" aria-hidden="true">{mark(st)}</span>}
              </button>
            );
          })}
        </div>
      ) : (
        CATEGORIES.map(([cat]) => {
          const rows = list.filter((i) => i.category === cat);
          if (!rows.length) return null;
          return (
            <div key={cat}>
              <p className="eyebrow">{CATEGORY_LABEL[cat]}</p>
              <ul className="train-list">
                {rows.map((item) => {
                  const st = s.state[item.id];
                  return (
                    <li key={item.id}>
                      <button className={`pack-box ${st}`} disabled={!canTick || busy === item.id || (st === 'verified' && !grown)} onClick={() => tick(item)} aria-label={`${item.name}, ${label(st)}`}>{mark(st)}</button>
                      <div className="train-body">
                        <span className="title">{item.emoji} {item.name}</span>
                        {(item.note || item.switch_on) && <span className="meta">{item.switch_on ? 'Just this switch' : ''}{item.note && item.switch_on ? ' · ' : ''}{item.note || ''}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })
      )}

      {simple && list.some((i) => i.note) && list.filter((i) => i.note).map((i) => <p key={i.id} className="small muted">{i.emoji} {i.note}</p>)}
      {allDone && <p className="pack-done">{simple ? 'All packed! ⭐' : 'All packed and checked.'}</p>}
      {grown && s.waiting > 0 && (
        <button className="primary" disabled={busy === 'verify'} onClick={verify}>
          {busy === 'verify' ? 'Saving…' : `Looks good: ${s.waiting} item${s.waiting === 1 ? '' : 's'}, +${s.waiting * PACKING_XP} XP`}
        </button>
      )}
      {error && <p className="error">{error}</p>}
      {editing && <EditSheet person={person} items={data.packItems} sw={sw} today={today} onClose={() => setEditing(false)} reload={reload} />}
    </section>
  );
}

function EditSheet({ person, items, sw, today, onClose, reload }) {
  const [emoji, setEmoji] = useState('🎒');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('other');
  const [always, setAlways] = useState(true);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const mine = items.filter((i) => i.active && i.member_id === person.id && (!i.switch_on || i.switch_on >= today));
  const list = [...listFor(mine.filter((i) => !i.switch_on), person.id, null), ...mine.filter((i) => i.switch_on).sort((a, b) => a.switch_on.localeCompare(b.switch_on))];

  async function add(e) {
    e.preventDefault();
    setBusy('add');
    setError('');
    const sort = Math.max(0, ...mine.map((i) => i.sort || 0)) + 1;
    const res = await supabase.from('packing_items').insert({
      member_id: person.id,
      emoji: emoji.trim() || '🎒',
      name: name.trim(),
      category,
      note: note.trim() || null,
      switch_on: always ? null : sw.date,
      sort,
    });
    setBusy('');
    if (res.error) return setError(res.error.message);
    setName('');
    setNote('');
    reload();
  }

  async function remove(item) {
    setBusy(item.id);
    setError('');
    const res = await supabase.from('packing_items').update({ active: false }).eq('id', item.id);
    setBusy('');
    if (res.error) return setError(res.error.message);
    reload();
  }

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={`${person.name}'s packing list`} onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2>{person.name}'s packing list</h2>
          <button className="link" onClick={onClose}>Close</button>
        </div>
        <ul className="train-list">
          {list.map((i) => (
            <li key={i.id}>
              <div className="train-body">
                <span className="title">{i.emoji} {i.name}</span>
                <span className="meta">{CATEGORY_LABEL[i.category]}{i.switch_on ? ` · just ${fmt(i.switch_on)}` : ' · every switch'}{i.note ? ` · ${i.note}` : ''}</span>
              </div>
              <button className="link small danger" disabled={busy === i.id} onClick={() => remove(i)}>Remove</button>
            </li>
          ))}
        </ul>
        <form className="form" onSubmit={add}>
          <p className="eyebrow">Add an item</p>
          <div className="pack-add">
            <label>Emoji<input value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={8} /></label>
            <label>Item<input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required /></label>
          </div>
          <label>Group
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <div className="chips">
            <button type="button" className={always ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => setAlways(true)}>Every switch</button>
            <button type="button" className={!always ? 'chip on' : 'chip'} style={{ '--c': 'var(--accent)' }} onClick={() => setAlways(false)}>Just {fmt(sw.date)}</button>
          </div>
          <label>Note (optional)<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} /></label>
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy === 'add' || !name.trim()}>{busy === 'add' ? 'Adding…' : 'Add'}</button>
        </form>
        <p className="muted small">Removing an item keeps any XP already earned for it.</p>
      </div>
    </div>
  );
}

// How many packed items are waiting for a parent to check, across the boys.
export function packingWaiting(data, today) {
  if (!data.packingReady) return 0;
  const sw = packingSwitch(today, data.pattern, data.overrides);
  if (!sw) return 0;
  return data.members
    .filter((m) => m.role === 'kid')
    .reduce((n, m) => n + packingState(listFor(data.packItems, m.id, sw.date), data.packChecks, sw.date).waiting, 0);
}

// One line for a boy's Handoff tile: "Pack for Fri, Dec 4: 3 of 11".
export function packingLine(person, data, today) {
  if (!data.packingReady) return '';
  const sw = packingSwitch(today, data.pattern, data.overrides);
  if (!sw) return '';
  const s = packingState(listFor(data.packItems, person.id, sw.date), data.packChecks, sw.date);
  if (!s.total) return '';
  return `Pack for ${sw.date === today ? 'today' : fmt(sw.date)}: ${s.packed} of ${s.total}`;
}
