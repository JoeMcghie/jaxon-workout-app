import type { BlockType, Exercise, Settings, Workout, WorkoutBlock, WorkoutItem } from '../types';
import { uid } from './id';

const STRENGTH = new Set(['lower', 'upper']);

/** Sensible defaults from the exercise and Jaxon's level (NSCA youth guidance). */
export function makeItem(ex: Exercise, settings: Pick<Settings, 'level'>): WorkoutItem {
  const beginner = settings.level === 'beginner';
  const isStrength = STRENGTH.has(ex.category) && (ex.tracking === 'reps' || ex.tracking === 'reps_weight');
  const sets = isStrength ? (beginner ? 2 : 3) : ex.category === 'mobility' || ex.category === 'warmup' ? 1 : 2;
  const reps = isStrength ? (beginner ? 12 : 10) : ex.defaultReps;
  return {
    id: uid('i'),
    exerciseId: ex.id,
    sets,
    targetReps: ex.tracking === 'reps' || ex.tracking === 'reps_weight' || ex.tracking === 'reps_time' ? reps ?? 10 : undefined,
    targetSeconds: ex.tracking === 'time' || ex.tracking === 'reps_time' ? ex.defaultSeconds ?? 30 : undefined,
    targetDistance: ex.tracking === 'distance_time' ? ex.defaultDistance ?? 20 : undefined,
    restSeconds: ex.defaultRest,
    perSide: ex.perSide,
  };
}

export function blockTypeFor(ex: Exercise): BlockType {
  if (ex.tracking === 'time' && ex.category !== 'conditioning') return 'hold';
  if (ex.tracking === 'distance_time') return 'interval';
  return 'straight';
}

export function makeBlock(ex: Exercise, settings: Pick<Settings, 'level'>): WorkoutBlock {
  const type = blockTypeFor(ex);
  const item = makeItem(ex, settings);
  return {
    id: uid('b'),
    type,
    section: ex.category === 'warmup' ? 'warmup' : ex.category === 'mobility' ? 'cooldown' : 'main',
    rounds: type === 'interval' ? 4 : 1,
    restAfterRound: 60,
    items: type === 'interval' ? [{ ...item, sets: 1 }] : [item],
  };
}

/** The suggested warm-up block every new workout starts with. */
export function warmupBlock(exercises: Map<string, Exercise>, settings: Pick<Settings, 'level'>): WorkoutBlock | undefined {
  const ids = ['jog-easy', 'leg-swings', 'walking-lunge', 'band-lateral-walk'].filter((id) => exercises.has(id));
  if (!ids.length) return undefined;
  return {
    id: uid('b'),
    type: 'circuit',
    section: 'warmup',
    rounds: 1,
    restAfterRound: 30,
    items: ids.map((id) => ({ ...makeItem(exercises.get(id)!, settings), sets: 1, restSeconds: 0 })),
  };
}

/** Deep copy with fresh ids (for "Copy and edit" and Duplicate). */
export function cloneWorkout(w: Workout, name = w.name): Workout {
  const now = Date.now();
  return {
    ...w,
    id: uid('w'),
    name,
    isTemplate: false,
    createdBy: 'athlete',
    createdAt: now,
    updatedAt: now,
    lastDoneAt: undefined,
    blocks: w.blocks.map((b) => ({ ...b, id: uid('b'), items: b.items.map((i) => ({ ...i, id: uid('i') })) })),
  };
}

export function moveInArray<T>(arr: T[], index: number, delta: number): T[] {
  const j = index + delta;
  if (j < 0 || j >= arr.length) return arr;
  const copy = [...arr];
  [copy[index], copy[j]] = [copy[j], copy[index]];
  return copy;
}
