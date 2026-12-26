import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useNav } from '../../nav';
import { useExerciseMap, useSettings, useToday } from '../../hooks';
import { Empty, NavBar, Row, Section } from '../../components/ui';
import { PB_LABELS } from '../../lib/pb';
import { formatDay, startOfMonth } from '../../lib/dates';
import { formatPB } from './format';

export default function ProgressScreen() {
  const nav = useNav();
  const exMap = useExerciseMap();
  const settings = useSettings();
  const today = useToday();
  const pbs = useLiveQuery(() => db.pbs.toArray(), []) ?? [];
  const sessions = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().toArray(), []) ?? [];
  const done = sessions.filter((s) => s.endedAt);
  const month = done.filter((s) => s.date >= startOfMonth(today));
  const monthMinutes = month.reduce((m, s) => m + Math.round((s.endedAt! - s.startedAt) / 60000), 0);
  const monthPBs = pbs.filter((p) => p.date >= startOfMonth(today)).length;
  const recentPBs = [...pbs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const trainedIds = [...new Set(pbs.map((p) => p.exerciseId))].filter((id) => exMap.has(id));

  return (
    <>
      <NavBar />
      <div className="scroll">
        <div className="large-title">Progress</div>
        <div className="section">
          <div className="card">
            <div className="small muted">This month</div>
            <div className="btn-row mt-s center">
              <div><div className="bold num" style={{ fontSize: 28 }}>{month.length}</div><div className="small muted">sessions</div></div>
              <div><div className="bold num" style={{ fontSize: 28 }}>{monthMinutes}</div><div className="small muted">minutes</div></div>
              <div><div className="bold num" style={{ fontSize: 28 }}>{monthPBs}</div><div className="small muted">PBs</div></div>
            </div>
          </div>
        </div>

        <Section title="Recent personal bests">
          {recentPBs.length === 0 && <Empty>Personal bests show up here as you train. They come from normal sets, never max testing.</Empty>}
          {recentPBs.map((p) => (
            <Row key={p.id} left={<span className="pb-badge">PB</span>} title={exMap.get(p.exerciseId)?.name ?? 'Exercise'}
              subtitle={`${PB_LABELS[p.measure]} · ${formatDay(p.date)}`} value={formatPB(p, settings.units)}
              onClick={() => nav.push({ name: 'exerciseProgress', id: p.exerciseId })} chevron />
          ))}
        </Section>

        {trainedIds.length > 0 && (
          <Section title="Charts by exercise">
            {trainedIds.map((id) => <Row key={id} title={exMap.get(id)!.name} onClick={() => nav.push({ name: 'exerciseProgress', id })} chevron />)}
          </Section>
        )}

        <Section title="History" action={done.length > 5 ? <button onClick={() => nav.push({ name: 'history' })}>See all</button> : undefined}>
          {done.length === 0 && <Empty>Finished sessions show up here.</Empty>}
          {done.slice(0, 5).map((s) => (
            <Row key={s.id} title={s.workoutName} subtitle={`${formatDay(s.date)} · ${Math.round((s.endedAt! - s.startedAt) / 60000)} min${s.rpe ? ` · effort ${s.rpe}/10` : ''}`}
              onClick={() => nav.push({ name: 'sessionDetail', id: s.id })} chevron />
          ))}
        </Section>
      </div>
    </>
  );
}
