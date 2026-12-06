'use client';
import { useState } from 'react';
import { todayISO, addDays, fmt, fmtTime, weekday, daysBetween } from '@/lib/dates.mjs';
import { HOUSES, houseFor, nextChange } from '@/lib/custody.mjs';
import { byWhen } from '@/lib/team.mjs';

const paths = {
  today: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h1m4 0h1m4 0h1M8 17h1m4 0h1"/></>,
  handoff: <><path d="M3 7h17m-5-5 5 5-5 5M21 17H4m5-5-5 5 5 5"/></>,
  rewards: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"/>,
  more: <><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  check: <><rect x="4" y="4" width="16" height="17" rx="2"/><path d="m8 12 3 3 5-6M9 2h6v4H9z"/></>,
  training: <><path d="M6 12h12M3 8v8m3-10v12m12-12v12m3-10v8"/></>,
  talk: <path d="M21 11a8 8 0 0 1-8 8H8l-5 3v-8a8 8 0 0 1 8-10h2a8 8 0 0 1 8 7Z"/>,
  bag: <><rect x="5" y="7" width="14" height="14" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M5 13h14m-12 4h10"/></>,
  box: <><path d="m3 7 9-4 9 4v10l-9 4-9-4Zm0 0 9 4 9-4m-9 4v10m-5-16 9 4"/></>,
  school: <><path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v6q6 5 12 0v-6m4-2v8"/></>,
  sport: <><circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1 5H9l-1-5Zm0 0V3m4 7 5-2m-6 7 3 4m-9-4-3 4M8 10 3 8"/></>,
  person: <><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  arrow: <path d="m9 5 7 7-7 7"/>,
  plane: <path d="M10.5 4.5c0-1 .7-2 1.5-2s1.5 1 1.5 2v5l8 4.5v2l-8-2.5v4.5l2.5 2v1.5L12 20.5l-4 1v-1.5l2.5-2V14l-8 2.5v-2l8-4.5Z"/>,
};
export function LoyIcon({name,size=22}) { return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name] || paths.calendar}</svg>; }
export function LoyBrand() { return <div className="loy-brand"><img src="/loy-coastal.png" alt="Loy Family Organizer" width="897" height="114"/></div>; }
export function BottomNav({screen,onNavigate}) {return <nav className="loy-bottom" aria-label="Main navigation">{[['today','Today'],['calendar','Calendar'],['handoff','Handoff'],['rewards','Rewards'],['more','More']].map(([key,label])=><button key={key} type="button" className={screen===key?'selected':''} aria-current={screen===key?'page':undefined} onClick={()=>onNavigate(key)}><LoyIcon name={key}/><span>{label}</span></button>)}</nav>;}
export function SectionTitle({icon,title,children}) {return <div className="loy-section-heading"><span className="loy-section-icon"><LoyIcon name={icon}/></span><h2>{title}</h2>{children}</div>;}
export function CustodyHero({data,today,name,person=false}) {
 const night=houseFor(today,data.pattern,data.overrides), next=nextChange(today,data.pattern,data.overrides);
 const house=night?.house, nextHouse=next?.house;
 const label=house?(HOUSES[house]?.label+(house==='travel'?'':' house')):'Not set';
 const destination=nextHouse?(HOUSES[nextHouse]?.label+(nextHouse==='travel'?'':' house')):'';
 return <section className={'loy-hero '+(person?'person-hero':'')}>
  {!person&&<div className="loy-welcome"><h1>{name?`Welcome, ${name}`:'Family overview'}</h1><p>{fmt(today,{weekday:'long',month:'long',day:'numeric'})}</p></div>}
  <div className="loy-custody-grid"><div className={'loy-custody h-'+(house||'none')}><LoyIcon name="today" size={28}/><div><span>Tonight</span><strong>{label}</strong>{night?.note&&<small>{night.note}</small>}</div></div><div className={'loy-custody next h-'+(nextHouse||'none')}><LoyIcon name="handoff" size={28}/><div><span>Next handoff</span><strong>{next?fmt(next.date):'Not scheduled'}</strong>{next&&<small>{destination}{weekday(next.date)===5?' · Regular handoff 4 PM':''}</small>}</div></div></div>
 </section>;
}
export function PersonHeader({person,bank}) {return <section className="loy-profile" style={{'--person':person.color}}><span className="loy-avatar">{person.name.slice(0,1)}</span><div><h1>{person.name}</h1><p className="muted small">Personal organizer</p></div>{bank&&<div className="loy-balance"><LoyIcon name="rewards"/><strong>{bank.available} XP</strong><span>Available{bank.held?` · ${bank.held} held`:''}</span></div>}</section>;}
export function QuickTile({icon,title,detail,onClick,accent}) {return <button type="button" className={'loy-tile '+(accent?'orange':'')} onClick={onClick}><LoyIcon name={icon} size={27}/><span><strong>{title}</strong><small>{detail}</small></span><LoyIcon name="arrow" size={17}/></button>;}
export function PointsOverview({data,onClick}) {const kids=data.members.filter(m=>m.role==='kid');const rows=kids.map(m=>({m,bank:data.banks.find(b=>b.member_id===m.id)})).filter(x=>x.bank);if(!data.pointsReady||!rows.length)return null;return <section className="card loy-points-overview"><SectionTitle icon="rewards" title="Rewards & XP"><button className="link" onClick={onClick}>View</button></SectionTitle>{rows.map(({m,bank})=><div className="loy-point-row" key={m.id}><span style={{color:m.color}}>{m.name}</span><strong>{bank.available} XP</strong></div>)}</section>;}
export function Attention({data,isParent,seesAll,today,onRewards,onChanges,packing=0,onPacking,chores=0,onChores}) {const pending=isParent?data.requests.filter(r=>r.status==='pending').length:0;const changes=seesAll?data.changes.length:0;const overdue=data.items.filter(i=>!i.done&&i.due_on<today).length;if(!pending&&!changes&&!overdue&&!packing&&!chores)return null;return <section className="card loy-attention"><SectionTitle icon="bell" title="Needs your attention"/>{pending>0&&<QuickTile icon="rewards" title={`${pending} reward request${pending===1?'':'s'}`} detail="Awaiting approval" onClick={onRewards}/>} {changes>0&&<QuickTile icon="handoff" title={`${changes} shared update${changes===1?'':'s'}`} detail="Review what changed" onClick={onChanges}/>} {chores>0&&<QuickTile icon="check" title={`${chores} to OK`} detail="Chores and jobs the boys marked done" onClick={onChores}/>} {packing>0&&<QuickTile icon="bag" title={`${packing} packed item${packing===1?'':'s'} to check`} detail="Check the bag, then tap Looks good" onClick={onPacking}/>} {overdue>0&&<div className="loy-attention-row"><LoyIcon name="check"/><span>{overdue} past-due item{overdue===1?'':'s'} · review below</span></div>}</section>;}
export function CalendarView({data,people,today,canEdit,onNight,onEdit,renderItems,initialMember}) {
 const [mode,setMode]=useState('month'),[selected,setSelected]=useState(today),[filter,setFilter]=useState(initialMember||'all');
 const month=selected.slice(0,7)+'-01'; const first=addDays(month,-weekday(month));
 const week=addDays(selected,-weekday(selected)); const count=mode==='month'?42:7;
 const start=mode==='month'?first:week;
 const dates=Array.from({length:count},(_,i)=>addDays(start,i));
 const visiblePeople=people.filter(p=>p.role==='kid'||p.role==='parent');
 const byId=Object.fromEntries(visiblePeople.map(p=>[p.id,p]));
 const entries=[...data.items,...data.team,...(data.tripDays||[])].filter(e=>filter==='all'||(e.team?e.member_ids.includes(filter):e.member_id===filter)).sort(byWhen);
 const inDay=d=>entries.filter(e=>e.due_on===d);
 const dots=d=>[...new Set(inDay(d).flatMap(e=>e.team?e.member_ids:[e.member_id]))].map(id=>byId[id]).filter(Boolean);
 function move(dir){if(mode==='month'){const [y,m]=selected.split('-').map(Number);setSelected(new Date(Date.UTC(y,m-1+dir,1)).toISOString().slice(0,10));}else setSelected(d=>addDays(d,dir*7));}
 const selectedHouse=houseFor(selected,data.pattern,data.overrides);
 const next=nextChange(today,data.pattern,data.overrides);
 return <><section className="loy-page-title"><LoyIcon name="calendar" size={32}/><div><h1>Family calendar</h1><p>Schedules · events · {canEdit?'where the boys are staying':"where we're staying"}</p></div></section>
 <div className="loy-segments" aria-label="Calendar view">{['month','week','agenda'].map(v=><button key={v} onClick={()=>setMode(v)} aria-pressed={mode===v}>{v[0].toUpperCase()+v.slice(1)}</button>)}</div>
 <div className="loy-filters"><button aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>All</button>{visiblePeople.map(p=><button key={p.id} style={{'--person':p.color}} aria-pressed={filter===p.id} onClick={()=>setFilter(p.id)}>{p.name}</button>)}</div>
 <section className="card loy-calendar"><div className="row-between"><button onClick={()=>move(-1)} aria-label="Previous period">‹</button><h2>{mode==='month'?fmt(month,{month:'long',year:'numeric'}):`${fmt(week,{month:'short',day:'numeric'})} – ${fmt(addDays(week,6),{month:'short',day:'numeric'})}`}</h2><button onClick={()=>move(1)} aria-label="Next period">›</button></div>
 <button className="link" onClick={()=>setSelected(today)}>Go to today</button>
 {mode!=='agenda'&&<div className="loy-month-grid">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=><span key={d} className="loy-day-heading">{d}</span>)}{dates.map(d=>{const n=houseFor(d,data.pattern,data.overrides);return <button key={d} className={'loy-day h-'+(n?.house||'none')+(d===selected?' selected':'')+(d===today?' is-today':'')+(mode==='month'&&d.slice(0,7)!==month.slice(0,7)?' outside':'')} onClick={()=>setSelected(d)} aria-label={`${fmt(d)}, ${n?HOUSES[n.house].label:'house not set'}, ${inDay(d).length} items`} aria-pressed={d===selected}><span>{Number(d.slice(-2))}</span><small>{n?HOUSES[n.house].short:'–'}</small><span className="loy-event-dots">{dots(d).map(p=><i key={p.id} style={{background:p.color}}/>)}</span></button>})}</div>}
 <div className="loy-cal-legend"><span><i className="dad"/> Dad</span><span><i className="mom"/> Mom</span><span><i className="travel"/> Travel</span><span className="muted">Color = overnight house</span></div></section>
 <section className="card"><SectionTitle icon="calendar" title={mode==='agenda'?'Week agenda':fmt(selected,{weekday:'long',month:'short',day:'numeric'})}/>{mode!=='agenda'&&selectedHouse&&<div className="row-between"><p className="small muted">Tonight: {HOUSES[selectedHouse.house].label}</p>{canEdit&&<button className="link" onClick={()=>onNight(selected)}>Change house</button>}</div>}{renderItems(mode==='agenda'?entries.filter(e=>e.due_on>=week&&e.due_on<=addDays(week,6)):inDay(selected),byId)}</section>
 {next&&<section className="card loy-next-banner"><LoyIcon name="handoff" size={28}/><div><strong>Upcoming handoff</strong><p className="small">{fmt(next.date)} · To {HOUSES[next.house].label}{weekday(next.date)===5?' · Regular 4 PM':''}</p></div></section>}</>;
}
