import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { CalendarEvent, EventType, Intensity, Workout } from '../types';
import { uid } from '../lib/id';
import { DEFAULT_INTENSITY } from '../lib/recurrence';
import { APP_TYPES, scheduleWarnings } from '../lib/planning';
import { EVENT_LABELS, INTENSITY_LABELS, WORKOUT_TO_EVENT } from '../lib/labels';
import { weekday, WEEKDAYS_SHORT } from '../lib/dates';
import { useExerciseMap } from '../hooks';
import { estimateMinutes } from '../lib/duration';
import { Row, Section, Segmented, Sheet, Stepper, Warnings } from './ui';
import WorkoutPicker from './WorkoutPicker';
import { ask } from '../lib/ask';

const TYPES: EventType[] = ['club', 'match', 'strength', 'speed', 'mobility', 'rest'];

export default function EventSheet({
  onClose,
  date,
  event,
  workout,
  occurrenceDate,
}: {
  onClose: () => void;
  date: string;
  event?: CalendarEvent;
  workout?: Workout;
  occurrenceDate?: string;
}) {
  const exMap = useExerciseMap();
  const events = useLiveQuery(() => db.events.toArray(), []) ?? [];
  const [e, setE] = useState<CalendarEvent>(
    event ?? {
      id: uid('e'),
      type: workout ? WORKOUT_TO_EVENT[workout.type] : 'club',
      title: workout?.name ?? '',
      date,
      time: workout ? '16:00' : '17:30',
      duration: workout ? estimateMinutes(workout, exMap) : 90,
      repeat: { kind: 'none' },
      workoutId: workout?.id,
      intensity: workout?.intensity,
      createdAt: Date.now(),
    },
  );
  const linked = useLiveQuery(() => (e.workoutId ? db.workouts.get(e.workoutId) : undefined), [e.workoutId]);
  const [picking, setPicking] = useState(false);
  const set = (p: Partial<CalendarEvent>) => setE((x) => ({ ...x, ...p }));
  const isApp = APP_TYPES.includes(e.type);
  const intensity: Intensity = e.intensity ?? DEFAULT_INTENSITY[e.type];
  const repeating = e.repeat.kind === 'weekly';
  const days = e.repeat.days ?? [weekday(e.date)];

  const warnings = scheduleWarnings(events, { date: e.date, type: e.type, intensity, excludeId: e.id });

  const save = async () => {
    const title = e.title.trim() || linked?.name || EVENT_LABELS[e.type];
    await db.events.put({ ...e, title });
    onClose();
  };

  const remove = async (scope: 'one' | 'all') => {
    if (scope === 'all' || !repeating) await db.events.delete(e.id);
    else if (occurrenceDate) {
      await db.events.update(e.id, { overrides: { ...(e.overrides ?? {}), [occurrenceDate]: { status: 'moved' } } });
    }
    onClose();
  };

  return (
    <>
      <Sheet open onClose={onClose} title={event ? 'Edit' : 'New event'} tall right={<button className="navbtn bold" onClick={save}>Save</button>}>
        <Section>
          <div className="field">
            <label htmlFor="ev-type">Type</label>
            <select id="ev-type" value={e.type} onChange={(x) => set({ type: x.target.value as EventType, intensity: undefined })}>
              {TYPES.map((t) => <option key={t} value={t}>{EVENT_LABELS[t]}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ev-title">Title</label>
            <input id="ev-title" placeholder={linked?.name ?? EVENT_LABELS[e.type]} value={e.title} onChange={(x) => set({ title: x.target.value })} />
          </div>
          {isApp && (
            <Row title="Workout" value={linked?.name ?? 'Choose'} onClick={() => setPicking(true)} chevron />
          )}
        </Section>
        <Warnings items={warnings} />
        <Section>
          <div className="field">
            <label htmlFor="ev-date">{repeating ? 'Starts' : 'Date'}</label>
            <input id="ev-date" type="date" value={e.date} onChange={(x) => x.target.value && set({ date: x.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="ev-time">Time</label>
            <input id="ev-time" type="time" value={e.time} onChange={(x) => x.target.value && set({ time: x.target.value })} />
          </div>
          <Row title="Minutes" right={<Stepper value={e.duration} onChange={(v) => set({ duration: v })} step={5} min={5} max={240} />} />
          {e.type !== 'rest' && (
            <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
              <span>How hard</span>
              <div style={{ margin: '0 -16px' }}>
                <Segmented
                  options={(['easy', 'moderate', 'hard'] as Intensity[]).map((v) => ({ value: v, label: INTENSITY_LABELS[v] }))}
                  value={intensity}
                  onChange={(v) => set({ intensity: v })}
                />
              </div>
            </div>
          )}
        </Section>
        <Section title="Repeat">
          <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <div style={{ margin: '0 -16px' }}>
              <Segmented
                options={[{ value: 'none', label: 'Once' }, { value: 'weekly', label: 'Every week' }]}
                value={e.repeat.kind}
                onChange={(k) => set({ repeat: k === 'none' ? { kind: 'none' } : { kind: 'weekly', days: [weekday(e.date)] } })}
              />
            </div>
            {repeating && (
              <div className="days-pick">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <button key={d} className={days.includes(d) ? 'on' : ''}
                    onClick={() => {
                      const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
                      if (next.length) set({ repeat: { ...e.repeat, days: next } });
                    }}>
                    {WEEKDAYS_SHORT[d].slice(0, 2)}
                  </button>
                ))}
              </div>
            )}
          </div>
          {repeating && (
            <div className="field">
              <label htmlFor="ev-until">Until</label>
              <input id="ev-until" type="date" value={e.repeat.until ?? ''} onChange={(x) => set({ repeat: { ...e.repeat, until: x.target.value || undefined } })} />
            </div>
          )}
        </Section>
        <Section>
          <div className="field">
            <label htmlFor="ev-loc">Location</label>
            <input id="ev-loc" placeholder="Optional" value={e.location ?? ''} onChange={(x) => set({ location: x.target.value || undefined })} />
          </div>
          <div className="field stack">
            <label htmlFor="ev-notes" className="small muted">Notes</label>
            <textarea id="ev-notes" value={e.notes ?? ''} onChange={(x) => set({ notes: x.target.value || undefined })} />
          </div>
        </Section>
        {event && (
          <Section>
            {repeating && occurrenceDate && <Row title="Delete this day only" danger onClick={() => remove('one')} />}
            <Row title={repeating ? 'Delete every week' : 'Delete'} danger onClick={() => { if (ask('Delete this event?')) void remove('all'); }} />
          </Section>
        )}
      </Sheet>
      <WorkoutPicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(w) => {
          set({ workoutId: w.id, intensity: w.intensity, duration: estimateMinutes(w, exMap), type: WORKOUT_TO_EVENT[w.type], title: e.title || w.name });
          setPicking(false);
        }}
      />
    </>
  );
}
