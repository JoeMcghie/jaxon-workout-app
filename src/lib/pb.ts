import type { Exercise, PBMeasure, PersonalBest, SetLog } from '../types';

export const PB_LABELS: Record<PBMeasure, string> = {
  max_weight: 'Heaviest weight',
  max_reps: 'Most reps',
  longest_hold: 'Longest hold',
  best_time: 'Fastest time',
  max_reps_in_time: 'Most reps in the time',
};

function measureFor(ex: Exercise, log: SetLog): { measure: PBMeasure; value: number; key: string } | undefined {
  if (log.isWarmup || log.pain) return undefined;
  switch (ex.tracking) {
    case 'reps_weight':
      if (log.weight && (log.reps ?? 0) > 0) return { measure: 'max_weight', value: log.weight, key: 'max_weight' };
      if (log.reps) return { measure: 'max_reps', value: log.reps, key: 'max_reps' };
      return undefined;
    case 'reps':
      return log.reps ? { measure: 'max_reps', value: log.reps, key: 'max_reps' } : undefined;
    case 'time':
      return log.seconds ? { measure: 'longest_hold', value: log.seconds, key: 'longest_hold' } : undefined;
    case 'distance_time':
      return log.seconds
        ? { measure: 'best_time', value: log.seconds, key: `best_time:${log.distance ?? ex.defaultDistance ?? 0}` }
        : undefined;
    case 'reps_time':
      return log.reps ? { measure: 'max_reps_in_time', value: log.reps, key: 'max_reps_in_time' } : undefined;
  }
}

const better = (m: PBMeasure, a: number, b: number) => (m === 'best_time' ? a < b : a > b);

/** Compare a session's logs with existing PBs; returns the PB records that improved. */
export function findNewPBs(
  logs: SetLog[],
  exercises: Map<string, Exercise>,
  existing: Map<string, PersonalBest>,
  date: string,
): PersonalBest[] {
  const best = new Map<string, PersonalBest>();
  for (const log of logs) {
    const ex = exercises.get(log.exerciseId);
    if (!ex) continue;
    const m = measureFor(ex, log);
    if (!m) continue;
    const id = `${ex.id}:${m.key}`;
    const current = best.get(id) ?? existing.get(id);
    if (current && !better(m.measure, m.value, current.value)) continue;
    best.set(id, { id, exerciseId: ex.id, measure: m.measure, value: m.value, date, setLogId: log.id, sessionId: log.sessionId });
  }
  return [...best.values()].filter((pb) => {
    const old = existing.get(pb.id);
    return !old || better(pb.measure, pb.value, old.value);
  });
}

/** Best value per session for charts (oldest first). */
export function seriesFor(ex: Exercise, logs: SetLog[], sessionDates: Map<string, string>): { date: string; value: number }[] {
  const perSession = new Map<string, number>();
  for (const log of logs) {
    if (log.exerciseId !== ex.id) continue;
    const m = measureFor(ex, log);
    if (!m) continue;
    const cur = perSession.get(log.sessionId);
    if (cur === undefined || better(m.measure, m.value, cur)) perSession.set(log.sessionId, m.value);
  }
  return [...perSession.entries()]
    .map(([sid, value]) => ({ date: sessionDates.get(sid) ?? '', value }))
    .filter((p) => p.date)
    .sort((a, b) => a.date.localeCompare(b.date));
}
