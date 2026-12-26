import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { Workout } from '../types';
import { useExerciseMap } from '../hooks';
import { estimateMinutes } from '../lib/duration';
import { INTENSITY_LABELS, WORKOUT_TYPE_LABELS } from '../lib/labels';
import { Empty, Row, Section, Sheet } from './ui';

export default function WorkoutPicker({ open, onClose, onPick, title = 'Choose a workout' }: { open: boolean; onClose: () => void; onPick: (w: Workout) => void; title?: string }) {
  const workouts = useLiveQuery(() => db.workouts.orderBy('updatedAt').reverse().toArray(), []) ?? [];
  const exMap = useExerciseMap();
  const mine = workouts.filter((w) => !w.isTemplate);
  const templates = workouts.filter((w) => w.isTemplate);
  const row = (w: Workout) => (
    <Row
      key={w.id}
      title={w.name}
      subtitle={`${WORKOUT_TYPE_LABELS[w.type]} · ${INTENSITY_LABELS[w.intensity]} · about ${estimateMinutes(w, exMap)} min`}
      onClick={() => onPick(w)}
      chevron
    />
  );
  return (
    <Sheet open={open} onClose={onClose} title={title} tall>
      {mine.length > 0 ? <Section title="My workouts">{mine.map(row)}</Section> : <Empty>No saved workouts yet. Templates below are ready to go.</Empty>}
      <Section title="Soccer templates">{templates.map(row)}</Section>
    </Sheet>
  );
}
