import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useNav } from '../../nav';
import { useToday } from '../../hooks';
import { NavBar, Segmented } from '../../components/ui';
import { IconChevronLeft, IconChevronRight, IconPlus } from '../../components/icons';
import EventSheet from '../../components/EventSheet';
import {
  addDays, addMonths, formatDay, formatMonth, fromKey, rangeKeys, startOfMonth, startOfWeek, WEEKDAYS_SHORT,
} from '../../lib/dates';
import { expandEvents } from '../../lib/recurrence';
import { dayLoad, matchLabel, matchOffset } from '../../lib/planning';
import { EVENT_COLOR, EVENT_LABELS } from '../../lib/labels';

const loadColor = (l: number) => (l >= 5 ? 'var(--red)' : l >= 3 ? 'var(--amber)' : 'var(--green)');

export default function CalendarScreen() {
  const nav = useNav();
  const today = useToday();
  const [view, setView] = useState<'week' | 'month'>('week');
  const [anchor, setAnchor] = useState(today);
  const [adding, setAdding] = useState(false);
  const events = useLiveQuery(() => db.events.toArray(), []) ?? [];

  const weekStart = startOfWeek(anchor);
  const monthStart = startOfMonth(anchor);
  const gridStart = startOfWeek(monthStart);
  const days = view === 'week' ? rangeKeys(weekStart, 7) : rangeKeys(gridStart, 42);
  const occ = expandEvents(events, days[0], days[days.length - 1]);
  const byDay = new Map<string, typeof occ>();
  for (const o of occ) byDay.set(o.date, [...(byDay.get(o.date) ?? []), o]);

  const step = (n: number) => setAnchor(view === 'week' ? addDays(anchor, 7 * n) : addMonths(anchor, n));
  const title = view === 'week' ? `${formatDay(weekStart)} – ${formatDay(addDays(weekStart, 6))}` : formatMonth(monthStart);

  return (
    <>
      <NavBar
        left={<button className="navbtn" onClick={() => setAnchor(today)}>Today</button>}
        right={<button className="navbtn" onClick={() => setAdding(true)} aria-label="Add event"><IconPlus /></button>}
      />
      <div className="scroll">
        <div className="large-title">Calendar</div>
        <Segmented options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} value={view} onChange={setView} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 8px 0' }}>
          <button className="navbtn" onClick={() => step(-1)} aria-label="Previous"><IconChevronLeft /></button>
          <div className="bold">{title}</div>
          <button className="navbtn" onClick={() => step(1)} aria-label="Next"><IconChevronRight width={20} height={20} /></button>
        </div>

        {view === 'week' ? (
          <div className="section">
            <div className="group">
              {days.map((d) => {
                const list = byDay.get(d) ?? [];
                const load = dayLoad(list);
                const label = matchLabel(matchOffset(events, d));
                return (
                  <button key={d} className={`week-day${d === today ? ' today' : ''}`} onClick={() => nav.push({ name: 'day', date: d })}>
                    <div className="wd">
                      <div className="wd-name">{WEEKDAYS_SHORT[fromKey(d).getDay()]}</div>
                      <div className="wd-num">{fromKey(d).getDate()}</div>
                      <div className="loadbar" title={`Load ${load}`}><div style={{ width: `${Math.min(100, (load / 6) * 100)}%`, background: loadColor(load) }} /></div>
                    </div>
                    <div className="wd-events">
                      {label && <span className="pill match" style={{ alignSelf: 'flex-start' }}>{label}</span>}
                      {list.length === 0 && <span className="small muted" style={{ paddingTop: 6 }}>Free</span>}
                      {list.map((o) => (
                        <div key={o.event.id} className={`ev-chip ${o.status}`}>
                          <span className="dot" style={{ background: EVENT_COLOR[o.event.type] }} />
                          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.event.title}</span>
                          {o.status === 'done' && <span>✓</span>}
                        </div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-s">
            <div className="month-grid">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="mh">{WEEKDAYS_SHORT[d].slice(0, 1)}</div>)}
              {days.map((d) => {
                const list = byDay.get(d) ?? [];
                return (
                  <button key={d} className={`mcell${d.slice(0, 7) !== monthStart.slice(0, 7) ? ' other' : ''}${d === today ? ' today' : ''}`}
                    onClick={() => nav.push({ name: 'day', date: d })}>
                    <span className="mnum">{fromKey(d).getDate()}</span>
                    <span className="mdots">
                      {list.slice(0, 6).map((o) => (
                        <span key={o.event.id} className="dot" style={{ background: o.status === 'done' ? 'var(--text-3)' : EVENT_COLOR[o.event.type] }} />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="chips wrap mt">
              {(Object.keys(EVENT_LABELS) as (keyof typeof EVENT_LABELS)[]).map((t) => (
                <span key={t} className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span className="dot" style={{ background: EVENT_COLOR[t] }} /> {EVENT_LABELS[t]}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="section-footer pad">Coloured bars show how hard each day is. Hard sessions stay off the days next to a match.</div>
      </div>
      {adding && <EventSheet date={anchor} onClose={() => setAdding(false)} />}
    </>
  );
}
