import type { Exercise, Workout, WorkoutItem } from '../types';

const CHANGEOVER = 20; // seconds between exercises
const REP_SECONDS = 3; // a rough time per rep

function workSeconds(item: WorkoutItem, ex: Exercise | undefined): number {
  const sides = item.perSide ? 2 : 1;
  if (item.targetSeconds) return item.targetSeconds * sides;
  if (item.targetReps) return item.targetReps * REP_SECONDS * sides;
  if (item.targetDistance) return Math.max(5, item.targetDistance / 5) * sides; // ~5 m/s
  if (ex?.defaultSeconds) return ex.defaultSeconds * sides;
  return 30 * sides;
}

/** Estimated minutes: work + rest + a short changeover per exercise. */
export function estimateMinutes(workout: Pick<Workout, 'blocks'>, exercises: Map<string, Exercise>): number {
  let total = 0;
  for (const block of workout.blocks) {
    if (block.type === 'straight' || block.type === 'hold') {
      for (const item of block.items) {
        const ex = exercises.get(item.exerciseId);
        total += item.sets * workSeconds(item, ex) + Math.max(0, item.sets - 1) * item.restSeconds + CHANGEOVER;
      }
    } else if (block.type === 'interval') {
      for (const item of block.items) {
        const ex = exercises.get(item.exerciseId);
        total += block.rounds * (workSeconds(item, ex) + item.restSeconds) + CHANGEOVER;
      }
    } else {
      // superset / circuit
      const roundWork = block.items.reduce((s, item) => s + workSeconds(item, exercises.get(item.exerciseId)) + 10, 0);
      total += block.rounds * roundWork + Math.max(0, block.rounds - 1) * block.restAfterRound + CHANGEOVER;
    }
  }
  return Math.max(1, Math.round(total / 60));
}
