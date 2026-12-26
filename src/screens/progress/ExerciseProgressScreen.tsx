import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useNav } from '../../nav';
import { useExerciseMap, useSettings } from '../../hooks';
import { NavBar, Row, Section } from '../../components/ui';
import LineChart from '../../components/LineChart';
import { PB_LABELS, seriesFor } from '../../lib/pb';
import { formatDay } from '../../lib/dates';
import { toDisplayWeight } from '../../lib/format';
import { formatPB } from './format';

export default function ExerciseProgressScreen({ id }: { id: string }) {
  const nav = useNav();
  const exMap = useExerciseMap();
  const settings = useSettings();
  const ex = exMap.get(id);
  const logs = useLiveQuery(() => db.setLogs.where('exerciseId').equals(id).toArray(), [id]) ?? [];
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const pbs = useLiveQuery(() => db.pbs.where('exerciseId').equals(id).toArray(), [id]) ?? [];
  if (!ex) return <NavBar back={nav.pop} />;
  const dates = new Map(sessions.filter((s) => s.endedAt).map((s) => [s.id, s.date]));
  const series = seriesFor(ex, logs, dates);
  const isWeight = ex.tracking === 'reps_weight' && logs.some((l) => l.weight);
  const points = isWeight ? series.map((p) => ({ ...p, value: toDisplayWeight(p.value, settings.units) })) : series;
  const unit = isWeight ? ` ${settings.units}` : ex.tracking === 'reps' || ex.tracking === 'reps_time' ? '' : ' s';

  return (
    <>
      <NavBar back={nav.pop} title={ex.name} />
      <div className="scroll">
        <div className="large-title" style={{ fontSize: 26 }}>{ex.name}</div>
        <div className="subtitle">Best set each session</div>
        <div className="section"><div className="card"><LineChart points={points} format={(v) => `${v}${unit}`} lowerIsBetter={ex.tracking === 'distance_time'} /></div></div>
        <Section title="Personal bests">
          {pbs.map((p) => <Row key={p.id} left={<span className="pb-badge">PB</span>} title={PB_LABELS[p.measure]} subtitle={formatDay(p.date)} value={formatPB(p, settings.units)} />)}
        </Section>
        <Section><Row title="About this exercise" onClick={() => nav.go('library', { name: 'exercise', id })} chevron /></Section>
      </div>
    </>
  );
}
