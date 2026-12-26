import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import type { Occurrence } from '../../types';
import { useNav } from '../../nav';
import { useExerciseMap, useToday } from '../../hooks';
import { NavBar, Row, Section, Sheet, Warnings } from '../../components/ui';
import { IconPlus } from '../../components/icons';
import EventSheet from '../../components/EventSheet';
import { formatLongDay, formatTime, relativeDayLabel } from '../../lib/dates';
import { occurrencesOn } from '../../lib/recurrence';
import { APP_TYPES, matchLabel, matchOffset, scheduleWarnings } from '../../lib/planning';
import { EVENT_COLOR, EVENT_LABELS, INTENSITY_LABELS } from '../../lib/labels';
import { estimateMinutes } from '../../lib/duration';
import { readiness } from '../../lib/readiness';
import { moveOccurrence, setOccurrence, startSession } from '../../lib/sessions';
import { unlockAudio } from '../../lib/audio';

export default function DayScreen({ date }: { date: string }) {
  const nav = useNav();
  const today = useToday();
  const exMap = useExerciseMap();
  const events = useLiveQuery(() => db.events.toArray(), []) ?? [];
  const checkIn = useLiveQuery(() => db.checkIns.get(date), [date]);
  const sessions = useLiveQuery(() => db.sessions.where('date').equals(date).toArray(), [date]) ?? [];
  const workouts = useLiveQuery(() => db.workouts.toArray(), []) ?? [];
  const [edit, setEdit] = useState<Occurrence | 'new' | null>(null);
  const [moving, setMoving] = useState<Occurrence | null>(null);
  const [moveTo, setMoveTo] = useState(date);

  const list = occurrencesOn(events, date);
  const label = matchLabel(matchOffset(events, date));
  const r = checkIn ? readiness(checkIn) : undefined;
  const wById = new Map(workouts.map((w) => [w.id, w]));

  const start = async (o: Occurrence) => {
    const w = o.event.workoutId ? wById.get(o.event.workoutId) : undefined;
    if (!w) return setEdit(o);
    unlockAudio();
    await startSession(w, { event: o.event, occurrenceDate: o.date });
  };

  const moveWarnings = moving
    ? scheduleWarnings(events, { date: moveTo, type: moving.event.type, intensity: moving.intensity, excludeId: moving.event.repeat.kind === 'none' ? moving.event.id : undefined })
    : [];

  return (
    <>
      <NavBar back={nav.pop} backLabel="Calendar" title={relativeDayLabel(date, today)}
        right={<button className="navbtn" onClick={() => setEdit('new')} aria-label="Add"><IconPlus /></button>} />
      <div className="scroll">
        <div className="large-title" style={{ fontSize: 28 }}>{formatLongDay(date)}</div>
        {label && <div className="pad"><span className="pill match">{label}</span></div>}

        <Section title="Plan">
          {list.length === 0 && <Row title="Nothing planned" subtitle="Tap + to add training, a match or a workout." />}
          {list.map((o) => {
            const w = o.event.workoutId ? wById.get(o.event.workoutId) : undefined;
            const isApp = APP_TYPES.includes(o.event.type);
            return (
              <div key={o.event.id}>
                <Row
                  left={<span className="bar-swatch" style={{ background: EVENT_COLOR[o.event.type] }} />}
                  title={o.event.title}
                  subtitle={[
                    `${formatTime(o.event.time)} · ${o.event.duration} min`,
                    EVENT_LABELS[o.event.type],
                    INTENSITY_LABELS[o.intensity],
                    w ? `about ${estimateMinutes(w, exMap)} min of work` : undefined,
                    o.status !== 'planned' ? o.status : undefined,
                  ].filter(Boolean).join(' · ')}
                  onClick={() => setEdit(o)}
                  chevron
                />
                {isApp && o.status === 'planned' && (
                  <div className="btn-row" style={{ padding: '0 16px 12px' }}>
                    {date === today && <button className="btn small" onClick={() => start(o)}>Start</button>}
                    <button className="btn small grey" onClick={() => { setMoveTo(date); setMoving(o); }}>Move</button>
                    <button className="btn small grey" onClick={() => setOccurrence(o.event.id, o.date, 'skipped')}>Skip</button>
                    {date <= today && <button className="btn small grey" onClick={() => setOccurrence(o.event.id, o.date, 'done')}>Done</button>}
                  </div>
                )}
                {o.status === 'skipped' && (
                  <div style={{ padding: '0 16px 12px' }}><button className="link-btn" onClick={() => setOccurrence(o.event.id, o.date, 'planned')}>Undo skip</button></div>
                )}
              </div>
            );
          })}
        </Section>

        {sessions.filter((s) => s.endedAt).length > 0 && (
          <Section title="Completed">
            {sessions.filter((s) => s.endedAt).map((s) => (
              <Row key={s.id} title={s.workoutName} subtitle={`${Math.round((s.endedAt! - s.startedAt) / 60000)} min${s.rpe ? ` · effort ${s.rpe}/10` : ''}`}
                onClick={() => nav.go('progress', { name: 'sessionDetail', id: s.id })} chevron />
            ))}
          </Section>
        )}

        <Section title="Check-in">
          {r && checkIn ? (
            <Row title={r.title} subtitle={`${checkIn.sleepHours} h sleep · soreness ${checkIn.soreness}/5 · energy ${checkIn.energy}/5 · mood ${checkIn.mood}/5`} wrap />
          ) : (
            <Row title="No check-in for this day" />
          )}
        </Section>
      </div>

      {edit && (
        <EventSheet
          date={date}
          event={edit === 'new' ? undefined : edit.event}
          occurrenceDate={edit === 'new' ? undefined : edit.date}
          onClose={() => setEdit(null)}
        />
      )}
      <Sheet open={!!moving} onClose={() => setMoving(null)} title="Move session"
        right={<button className="navbtn bold" onClick={async () => { if (moving && moveTo !== date) await moveOccurrence(moving.event, moving.date, moveTo); setMoving(null); }}>Move</button>}>
        <Section>
          <div className="field">
            <label htmlFor="move-date">New day</label>
            <input id="move-date" type="date" value={moveTo} onChange={(e) => e.target.value && setMoveTo(e.target.value)} />
          </div>
        </Section>
        <Warnings items={moveWarnings} />
        {moving?.event.repeat.kind === 'weekly' && <div className="section-footer pad mt-s">Only this week's session moves. The weekly pattern stays the same.</div>}
      </Sheet>
    </>
  );
}
