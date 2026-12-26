import { useLiveQuery } from 'dexie-react-hooks';
import { db, getSettings } from '../../db';
import type { Workout } from '../../types';
import { useNav } from '../../nav';
import { useExerciseMap } from '../../hooks';
import { Empty, NavBar, Row, Section } from '../../components/ui';
import { IconPlus } from '../../components/icons';
import { estimateMinutes } from '../../lib/duration';
import { INTENSITY_LABELS, WORKOUT_TYPE_LABELS } from '../../lib/labels';
import { relativeDayLabel, toKey } from '../../lib/dates';
import { uid } from '../../lib/id';
import { warmupBlock } from '../../lib/builder';

export default function WorkoutsScreen() {
  const nav = useNav();
  const exMap = useExerciseMap();
  const workouts = useLiveQuery(() => db.workouts.orderBy('updatedAt').reverse().toArray(), []) ?? [];
  const mine = workouts.filter((w) => !w.isTemplate);
  const templates = workouts.filter((w) => w.isTemplate);

  const create = async () => {
    const settings = await getSettings();
    const warm = warmupBlock(exMap, settings);
    const now = Date.now();
    const w: Workout = {
      id: uid('w'), name: 'New workout', type: 'strength', intensity: 'moderate', blocks: warm ? [warm] : [],
      isTemplate: false, createdBy: 'athlete', createdAt: now, updatedAt: now,
    };
    await db.workouts.add(w);
    nav.push({ name: 'workout', id: w.id });
  };

  const row = (w: Workout) => (
    <Row
      key={w.id}
      title={w.name}
      subtitle={`${WORKOUT_TYPE_LABELS[w.type]} · ${INTENSITY_LABELS[w.intensity]} · about ${estimateMinutes(w, exMap)} min${w.lastDoneAt ? ` · last done ${relativeDayLabel(toKey(new Date(w.lastDoneAt))).toLowerCase()}` : ''}`}
      onClick={() => nav.push({ name: 'workout', id: w.id })}
      chevron
    />
  );

  return (
    <>
      <NavBar right={<button className="navbtn" onClick={create} aria-label="New workout"><IconPlus /></button>} />
      <div className="scroll">
        <div className="large-title">Workouts</div>
        <Section title="My workouts" action={<button onClick={create}>New</button>}>
          {mine.length ? mine.map(row) : <Empty>Build your own, or copy a template below and change it.</Empty>}
        </Section>
        <Section title="Soccer templates" footer="Ready-made sessions. Open one to start it, schedule it, or copy it to edit.">
          {templates.map(row)}
        </Section>
      </div>
    </>
  );
}
