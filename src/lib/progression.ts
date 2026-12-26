import type { Exercise, SetLog, Settings, WorkoutItem } from '../types';

export interface Suggestion {
  kind: 'increase' | 'hold' | 'dropback' | 'first' | 'none';
  weight?: number; // kg
  seconds?: number;
  message?: string;
}

/** Group logs by session, newest session first. Warm-up sets are ignored. */
export function bySession(logs: SetLog[]): SetLog[][] {
  const groups = new Map<string, SetLog[]>();
  for (const l of [...logs].sort((a, b) => b.at - a.at)) {
    if (l.isWarmup) continue;
    const g = groups.get(l.sessionId) ?? [];
    g.push(l);
    groups.set(l.sessionId, g);
  }
  return [...groups.values()];
}

const topWeight = (logs: SetLog[]) => Math.max(0, ...logs.map((l) => l.weight ?? 0));
const hitAllReps = (logs: SetLog[], target?: number) =>
  target != null && logs.length > 0 && logs.every((l) => !l.pain && (l.reps ?? 0) >= target);
const hitAllHolds = (logs: SetLog[], target?: number) =>
  target != null && logs.length > 0 && logs.every((l) => !l.pain && (l.seconds ?? 0) >= target);

function roundDown(value: number, step: number): number {
  return Math.floor(value / step + 1e-9) * step;
}

/**
 * The "smart pre-fill" from the design: after two sessions in a row that hit every
 * target rep at the same weight, suggest one small increase (at most 5%, or the
 * smallest step, and at most once a week). Missed reps → hold. Pain → drop back.
 */
export function suggestNext(
  ex: Exercise,
  item: WorkoutItem,
  history: SetLog[],
  settings: Pick<Settings, 'weightStep' | 'growthPhase'>,
  now: number = Date.now(),
): Suggestion {
  const sessions = bySession(history.filter((l) => l.exerciseId === ex.id));
  const last = sessions[0];
  if (!last) return { kind: 'first', message: 'First time: start light and focus on form.' };

  if (ex.tracking === 'reps_weight') {
    const w = topWeight(last);
    if (last.some((l) => l.pain)) {
      const back = roundDown(w * 0.9, settings.weightStep);
      return { kind: 'dropback', weight: back || undefined, message: 'Pain last time: drop back and see how it feels.' };
    }
    if (!hitAllReps(last, item.targetReps)) return { kind: 'hold', weight: w || undefined, message: w ? 'Same weight as last time.' : undefined };
    const prev = sessions[1];
    if (!prev || !w) return { kind: 'hold', weight: w || undefined };
    const prevW = topWeight(prev);
    if (prevW !== w || !hitAllReps(prev, item.targetReps)) return { kind: 'hold', weight: w };
    // At most one increase per exercise per week.
    const increasedRecently = sessions.some((s, i) => {
      const older = sessions[i + 1];
      return older && now - s[0].at < 7 * 86_400_000 && topWeight(s) > topWeight(older);
    });
    if (settings.growthPhase) return { kind: 'hold', weight: w, message: 'Growth phase: holding the load steady.' };
    if (increasedRecently) return { kind: 'hold', weight: w, message: 'Already went up this week: hold for now.' };
    const inc = Math.max(settings.weightStep, roundDown(w * 0.05, settings.weightStep));
    return { kind: 'increase', weight: w + inc, message: `Two strong sessions in a row: try +${inc} kg.` };
  }

  if (ex.tracking === 'time' && item.targetSeconds) {
    const prev = sessions[1];
    if (last.some((l) => l.pain)) return { kind: 'dropback', message: 'Pain last time: shorten the hold or skip it.' };
    if (prev && hitAllHolds(last, item.targetSeconds) && hitAllHolds(prev, item.targetSeconds))
      return { kind: 'increase', seconds: item.targetSeconds + 5, message: 'Strong holds twice: try 5 s longer.' };
  }
  return { kind: 'none' };
}

/** Logs from the most recent earlier session, for the "last time" column. */
export function lastTime(exerciseId: string, history: SetLog[], excludeSessionId?: string): SetLog[] {
  const sessions = bySession(history.filter((l) => l.exerciseId === exerciseId && l.sessionId !== excludeSessionId));
  return (sessions[0] ?? []).sort((a, b) => a.setNumber - b.setNumber || (a.side ?? '').localeCompare(b.side ?? ''));
}

/** Number of distinct sessions in which this exercise was logged. */
export function sessionCount(exerciseId: string, history: SetLog[]): number {
  return new Set(history.filter((l) => l.exerciseId === exerciseId && !l.pain).map((l) => l.sessionId)).size;
}
