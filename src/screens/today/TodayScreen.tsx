import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import type { Occurrence, Workout } from '../../types';
import { useNav } from '../../nav';
import { useSettings, useToday } from '../../hooks';
import { NavBar, Row, Section } from '../../components/ui';
import { IconCalendar, IconDumbbell, IconGear, IconPlay, IconTimer } from '../../components/icons';
import CheckInSheet from '../../components/CheckInSheet';
import WorkoutPicker from '../../components/WorkoutPicker';
import { StandaloneTimer } from '../../components/Timers';
import { addDays, formatLongDay, formatTime, relativeDayLabel, startOfWeek } from '../../lib/dates';
import { expandEvents } from '../../lib/recurrence';
import { APP_TYPES, matchLabel, matchOffset } from '../../lib/planning';
import { readiness, shortSleepNights } from '../../lib/readiness';
import { EVENT_COLOR, EVENT_LABELS } from '../../lib/labels';
import { moveOccurrence, setOccurrence, startSession } from '../../lib/sessions';
import { unlockAudio } from '../../lib/audio';

export default function TodayScreen() {
  const nav = useNav();
  const settings = useSettings();
  const today = useToday();
  const events = useLiveQuery(() => db.events.toArray(), []) ?? [];
  const checkIns = useLiveQuery(() => db.checkIns.where('date').between(addDays(today, -7), today, true, true).toArray(), [today]) ?? [];
  const weekStart = startOfWeek(today);
  const weekSessions = useLiveQuery(() => db.sessions.where('date').between(weekStart, addDays(weekStart, 6), true, true).toArray(), [weekStart]) ?? [];

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [picker, setPicker] = useState<{ occ?: Occurrence } | null>(null);

  const todayCheckIn = checkIns.find((c) => c.date === today);
  const ready = todayCheckIn ? readiness(todayCheckIn) : undefined;
  const shortNights = shortSleepNights(checkIns, today);
  const todays = expandEvents(events, today, today);
  const upcoming = expandEvents(events, addDays(today, 1), addDays(today, 3)).filter((o) => o.status === 'planned');
  const missed = expandEvents(events, addDays(today, -3), addDays(today, -1)).filter(
    (o) => o.status === 'planned' && APP_TYPES.includes(o.event.type),
  );
  const offset = matchOffset(events, today);
  const label = matchLabel(offset);

  const done = weekSessions.filter((s) => s.endedAt);
  const strengthDone = done.filter((s) => s.workoutSnapshot.type === 'strength' || s.workoutSnapshot.type === 'mixed').length;
  const warmupsDone = done.filter((s) => s.workoutSnapshot.type === 'injury_prevention').length;

  const start = async (w: Workout, occ?: Occurrence) => {
    unlockAudio();
    await startSession(w, occ ? { event: occ.event, occurrenceDate: occ.date } : {});
  };
  const startOcc = async (occ: Occurrence) => {
    const w = occ.event.workoutId ? await db.workouts.get(occ.event.workoutId) : undefined;
    if (w) await start(w, occ);
    else setPicker({ occ });
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';

  return (
    <>
      <NavBar right={<button className="navbtn" onClick={() => nav.push({ name: 'settings' })} aria-label="Settings"><IconGear /></button>} />
      <div className="scroll">
        {import.meta.env.VITE_PREVIEW && <div className="preview-banner">Preview with sample data. Nothing you do here is kept.</div>}
        <div className="large-title">{greeting}, {settings.athleteName}</div>
        <div className="subtitle">
          {formatLongDay(today)} {label && <span className="pill match" style={{ marginLeft: 6 }}>{label}</span>}
        </div>

        <div className="section">
          {ready ? (
            <button className={`readiness ${ready.level}`} style={{ width: '100%', textAlign: 'left' }} onClick={() => setCheckInOpen(true)}>
              <div className="bold">{ready.title}</div>
              <div className="small mt-s">{ready.advice}</div>
              <div className="tiny mt-s" style={{ opacity: 0.8 }}>Tap to change your check-in</div>
            </button>
          ) : (
            <button className="card" style={{ width: '100%', textAlign: 'left' }} onClick={() => setCheckInOpen(true)}>
              <div className="bold">Morning check-in</div>
              <div className="small muted">Sleep, soreness, energy and mood. Takes 20 seconds.</div>
              <div className="link-btn">Check in</div>
            </button>
          )}
          {shortNights >= 3 && (
            <div className="warning mt-s">
              <span>☾</span>
              <span>Under 8 hours' sleep on {shortNights} nights this week. Teens need 8 to 10 hours to recover and grow.</span>
            </div>
          )}
        </div>

        {missed.map((o) => (
          <div className="section" key={o.event.id + o.date}>
            <div className="card">
              <div className="bold">Missed: {o.event.title}</div>
              <div className="small muted">{relativeDayLabel(o.date, today)}. Move it to today, skip it, or mark it done?</div>
              <div className="btn-row mt-s">
                <button className="btn small secondary" onClick={() => moveOccurrence(o.event, o.date, today)}>Move</button>
                <button className="btn small grey" onClick={() => setOccurrence(o.event.id, o.date, 'skipped')}>Skip</button>
                <button className="btn small grey" onClick={() => setOccurrence(o.event.id, o.date, 'done')}>Done</button>
              </div>
            </div>
          </div>
        ))}

        <Section title="Today's plan" action={<button onClick={() => nav.go('calendar', { name: 'day', date: today })}>Edit</button>}>
          {todays.length === 0 && <Row title="Nothing planned" subtitle="Pick a workout below, or plan the week in Calendar." />}
          {todays.map((o) => {
            const isApp = APP_TYPES.includes(o.event.type);
            return (
              <Row
                key={o.event.id}
                left={<span className="bar-swatch" style={{ background: EVENT_COLOR[o.event.type] }} />}
                title={o.event.title}
                subtitle={`${formatTime(o.event.time)} · ${EVENT_LABELS[o.event.type]}${o.status !== 'planned' ? ` · ${o.status}` : ''}`}
                right={
                  isApp && o.status === 'planned' ? (
                    <button className="btn small" onClick={() => startOcc(o)}><IconPlay width={14} height={14} /> Start</button>
                  ) : o.status === 'done' ? (
                    <span className="pill accent">Done</span>
                  ) : undefined
                }
              />
            );
          })}
        </Section>

        <Section>
          <Row left={<IconDumbbell className="chev" style={{ color: 'var(--accent)' }} />} title="Start a workout" onClick={() => setPicker({})} chevron />
          <Row left={<IconTimer style={{ color: 'var(--accent)' }} />} title="Timer" subtitle="Countdown or intervals for field work" onClick={() => setTimerOpen(true)} chevron />
          <Row left={<IconCalendar style={{ color: 'var(--accent)' }} />} title="Plan the week" onClick={() => nav.go('calendar')} chevron />
        </Section>

        <Section title="This week" footer="Weekly goals, so a rest day never breaks a streak.">
          <GoalRow label="Strength sessions" done={strengthDone} goal={settings.weeklyStrengthGoal} />
          <GoalRow label="Injury prevention warm-ups" done={warmupsDone} goal={settings.weeklyWarmupGoal} />
        </Section>

        {upcoming.length > 0 && (
          <Section title="Coming up">
            {upcoming.map((o) => (
              <Row
                key={o.event.id + o.date}
                left={<span className="dot" style={{ background: EVENT_COLOR[o.event.type] }} />}
                title={o.event.title}
                subtitle={`${relativeDayLabel(o.date, today)} · ${formatTime(o.event.time)}`}
                onClick={() => nav.go('calendar', { name: 'day', date: o.date })}
                chevron
              />
            ))}
          </Section>
        )}
      </div>

      {checkInOpen && <CheckInSheet open onClose={() => setCheckInOpen(false)} date={today} existing={todayCheckIn} />}
      {timerOpen && <StandaloneTimer open onClose={() => setTimerOpen(false)} settings={settings} />}
      <WorkoutPicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        onPick={async (w) => {
          const occ = picker?.occ;
          setPicker(null);
          if (occ) await db.events.update(occ.event.id, { workoutId: w.id });
          await start(w, occ);
        }}
      />
    </>
  );
}

function GoalRow({ label, done, goal }: { label: string; done: number; goal: number }) {
  return (
    <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{label}</span>
        <span className="muted num">{done} of {goal}{done >= goal ? ' ✓' : ''}</span>
      </div>
      <div className="progress"><div style={{ width: `${Math.min(100, (done / Math.max(1, goal)) * 100)}%` }} /></div>
    </div>
  );
}
