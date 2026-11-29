'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase.mjs';
import { todayISO } from '@/lib/dates.mjs';
import { STATUS, whenText, isLate, splitDeliveries } from '@/lib/deliveries.mjs';

// Dad's Deliveries card, on his own tab only. Rows live in family.deliveries,
// which only Dad's login can read (the boys and Mom get nothing back).

export function DeliveriesCard({ rows, ready, today, reload }) {
  const [adding, setAdding] = useState(false);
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
        <button className="link small" onClick={() => setAdding(true)}>Add one</button>
      </div>
      {onTheWay.length === 0 ? (
        <p className="muted small">Nothing on the way.</p>
      ) : (
        <ul className="parcels">
          {onTheWay.map((d) => (
            <Parcel key={d.id} d={d} today={today}>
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
            <Parcel key={d.id} d={d} today={today}>
              <button className="link small muted" onClick={() => update(d, { status: 'in_transit', delivered_on: null })}>Not here yet</button>
            </Parcel>
          ))}
        </ul>
      )}
      {adding && <AddDelivery onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </section>
  );
}

function Parcel({ d, today, children }) {
  const late = isLate(d, today);
  return (
    <li className={`parcel${d.status === 'delivered' ? ' arrived' : ''}`}>
      <div className="parcel-body">
        <span className="title">{d.merchant}{d.item ? <span className="muted"> · {d.item}</span> : null}</span>
        <span className="meta">
          <span className={late ? 'when late' : 'when'}>{whenText(d, today)}</span>
          {d.status !== 'delivered' && <span className={`st st-${d.status}`}>{STATUS[d.status] || d.status}</span>}
          {d.carrier && <span>{d.carrier}</span>}
        </span>
      </div>
      <div className="parcel-actions">{children}</div>
    </li>
  );
}

function AddDelivery({ onClose, onSaved }) {
  const [f, setF] = useState({ merchant: '', item: '', carrier: '', expected_on: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const res = await supabase.from('deliveries').insert({
      source: 'manual',
      merchant: f.merchant.trim(),
      item: f.item.trim() || null,
      carrier: f.carrier.trim() || null,
      status: 'in_transit',
      expected_on: f.expected_on || null,
    });
    setBusy(false);
    if (res.error) return setError(res.error.message);
    onSaved();
  }

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Add a delivery" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2>Add a delivery</h2>
          <button className="link" onClick={onClose}>Close</button>
        </div>
        <form className="form" onSubmit={save}>
          <label>From<input value={f.merchant} onChange={set('merchant')} placeholder="Amazon" required maxLength={80} autoFocus /></label>
          <label>What (optional)<input value={f.item} onChange={set('item')} placeholder="Running shoes" maxLength={160} /></label>
          <div className="two">
            <label>Carrier (optional)<input value={f.carrier} onChange={set('carrier')} placeholder="UPS" maxLength={40} /></label>
            <label>Expected (optional)<input type="date" value={f.expected_on} min={todayISO()} onChange={set('expected_on')} /></label>
          </div>
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </form>
      </div>
    </div>
  );
}
