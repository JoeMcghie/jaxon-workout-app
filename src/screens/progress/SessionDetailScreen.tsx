import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import type { SetLog } from '../../types';
import { useNav } from '../../nav';
import { useExerciseMap, useSettings } from '../../hooks';
import { NavBar, Row, Section } from '../../components/ui';
import { formatLongDay } from '../../lib/dates';
import { formatWeight } from '../../lib/format';
import { PAIN_LABELS } from '../../lib/labels';
import { deleteSession } from '../../lib/sessions';
import { ask } from '../../lib/ask';

export default function SessionDetailScreen({ id }: { id: string }) {
  const nav = useNav();
  const exMap = useExerciseMap();
  const settings = useSettings();
  const s = useLiveQuery(() => db.sessions.get(id), [id]);
  const logs = useLiveQuery(() => db.setLogs.where('sessionId').equals(id).sortBy('at'), [id]) ?? [];
  if (!s) return <NavBar back={nav.pop} />;
  const byEx = new Map<string, SetLog[]>();
  for (const l of logs) byEx.set(l.exerciseId, [...(byEx.get(l.exerciseId) ?? []), l]);
  const minutes = s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) : 0;

  return (
    <>
      <NavBar back={nav.pop} title={s.workoutName} />
      <div className="scroll">
        <div className="large-title" style={{ fontSize: 26 }}>{s.workoutName}</div>
        <div className="subtitle">{formatLongDay(s.date)}</div>
        <Section>
          <Row title="Time" value={`${minutes} min`} />
          {s.rpe && <Row title="Effort" value={`${s.rpe}/10`} />}
          {s.load && <Row title="Training load" subtitle="Effort × minutes" value={s.load} />}
          {s.note && <Row title={s.note} wrap />}
        </Section>
        {[...byEx.entries()].map(([exId, list]) => (
          <Section key={exId} title={exMap.get(exId)?.name ?? 'Exercise'}>
            {list.map((l) => (
              <Row key={l.id}
                left={<span className="pill">{l.pain ? '!' : l.isWarmup ? 'W' : l.setNumber}{l.side ? ` ${l.side}` : ''}</span>}
                title={l.pain ? `Stopped: ${PAIN_LABELS[l.pain]} hurt` : [l.reps != null && `${l.reps} reps`, l.weight && formatWeight(l.weight, settings.units), l.seconds != null && `${l.seconds} s`, l.distance && `${l.distance} m`].filter(Boolean).join(' · ')}
                subtitle={[l.rir != null && `${l.rir} more in the tank`, l.note].filter(Boolean).join(' · ') || undefined}
              />
            ))}
          </Section>
        ))}
        <Section>
          <Row title="Delete session" danger onClick={async () => { if (ask('Delete this session from history?')) { await deleteSession(id); nav.pop(); } }} />
        </Section>
      </div>
    </>
  );
}
