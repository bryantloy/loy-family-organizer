'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase.mjs';
import { todayISO } from '@/lib/dates.mjs';
import { STATUS, whenText, isLate, splitDeliveries } from '@/lib/deliveries.mjs';

// Dad's Deliveries card, on his own tab only. Rows live in family.deliveries,
// which only Dad's login can read (the boys and Mom get nothing back).

export function DeliveriesCard({ rows, ready, today, reload }) {
  const [editing, setEditing] = useState(null); // {} to add, a row to edit
  const [showArrived, setShowArrived] = useState(false);
  const [error, setError] = useState('');

  if (!ready) {
    return (
      <section className="card">
        <h2>Deliveries</h2>
        <p className="muted small">Your packages show here once the deliveries setup SQL has been run in Supabase.</p>
      </section>
    );
  }

  const { onTheWay, arrived } = splitDeliveries(rows, today);

  async function update(d, patch) {
    setError('');
    const res = await supabase.from('deliveries').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', d.id);
    if (res.error) setError(res.error.message);
    reload();
  }

  return (
    <section className="card deliveries">
      <div className="row-between">
        <h2>Deliveries</h2>
        <button className="link small" onClick={() => setEditing({})}>Add one</button>
      </div>
      {onTheWay.length === 0 ? (
        <p className="muted small">Nothing on the way.</p>
      ) : (
        <ul className="parcels">
          {onTheWay.map((d) => (
            <Parcel key={d.id} d={d} today={today} onEdit={() => setEditing(d)}>
              <button className="small" onClick={() => update(d, { status: 'delivered', delivered_on: today })}>Arrived</button>
              <button className="link small muted" aria-label={`Remove ${d.merchant}`} onClick={() => update(d, { hidden: true })}>Remove</button>
            </Parcel>
          ))}
        </ul>
      )}
      {error && <p className="error">{error}</p>}
      {arrived.length > 0 && (
        <button className="link small" onClick={() => setShowArrived((v) => !v)}>{showArrived ? 'Hide arrived' : `Arrived lately (${arrived.length})`}</button>
      )}
      {showArrived && (
        <ul className="parcels">
          {arrived.map((d) => (
            <Parcel key={d.id} d={d} today={today} onEdit={() => setEditing(d)}>
              <button className="link small muted" onClick={() => update(d, { status: 'in_transit', delivered_on: null })}>Not here yet</button>
            </Parcel>
          ))}
        </ul>
      )}
      {editing && <DeliverySheet d={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </section>
  );
}

function Parcel({ d, today, onEdit, children }) {
  const late = isLate(d, today);
  return (
    <li className={`parcel${d.status === 'delivered' ? ' arrived' : ''}`}>
      <button className="parcel-body" onClick={onEdit} aria-label={`Edit ${d.merchant}`}>
        <span className="title">{d.merchant}{d.item ? <span className="muted"> · {d.item}</span> : null}</span>
        <span className="meta">
          <span className={late ? 'when late' : 'when'}>{whenText(d, today)}</span>
          {d.status !== 'delivered' && <span className={`st st-${d.status}`}>{STATUS[d.status] || d.status}</span>}
          {d.carrier && <span>{d.carrier}</span>}
        </span>
      </button>
      <div className="parcel-actions">{children}</div>
    </li>
  );
}

// Add a package by hand, or fix one: tap it to change the store, item,
// carrier, day or status. Edited packages are marked so the scheduled check
// only updates their status from then on and keeps the rest as Dad set it.
const STATUS_CHOICES = ['ordered', 'preparing', 'shipped', 'in_transit', 'out_for_delivery', 'delayed', 'delivered'];

function DeliverySheet({ d, onClose, onSaved }) {
  const isNew = !d.id;
  const [f, setF] = useState({
    merchant: d.merchant || '',
    item: d.item || '',
    carrier: d.carrier || '',
    expected_on: d.expected_on || '',
    status: d.status || 'in_transit',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const row = {
      merchant: f.merchant.trim(),
      item: f.item.trim() || null,
      carrier: f.carrier.trim() || null,
      expected_on: f.expected_on || null,
      status: f.status,
      delivered_on: f.status === 'delivered' ? d.delivered_on || todayISO() : null,
      edited: true,
      updated_at: new Date().toISOString(),
    };
    const res = isNew
      ? await supabase.from('deliveries').insert({ ...row, source: 'manual' })
      : await supabase.from('deliveries').update(row).eq('id', d.id);
    setBusy(false);
    if (res.error) return setError(res.error.message);
    onSaved();
  }

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={isNew ? 'Add a delivery' : 'Edit delivery'} onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2>{isNew ? 'Add a delivery' : 'Edit delivery'}</h2>
          <button className="link" onClick={onClose}>Close</button>
        </div>
        <form className="form" onSubmit={save}>
          <label>From<input value={f.merchant} onChange={set('merchant')} placeholder="Amazon" required maxLength={80} autoFocus={isNew} /></label>
          <label>What (optional)<input value={f.item} onChange={set('item')} placeholder="Running shoes" maxLength={160} /></label>
          <div className="two">
            <label>Carrier (optional)<input value={f.carrier} onChange={set('carrier')} placeholder="UPS" maxLength={40} /></label>
            <label>Expected (optional)<input type="date" value={f.expected_on} onChange={set('expected_on')} /></label>
          </div>
          <label>Status
            <select value={f.status} onChange={set('status')}>{STATUS_CHOICES.map((k) => <option key={k} value={k}>{STATUS[k]}</option>)}</select>
          </label>
          {!isNew && d.source !== 'manual' && <p className="muted small">Your changes stay put. The 3-a-day check will only update whether it's on the way or delivered.</p>}
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </form>
      </div>
    </div>
  );
}
