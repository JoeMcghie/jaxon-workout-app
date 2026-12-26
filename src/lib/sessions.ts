import { db as defaultDb, getSettings, type TrainingDB } from '../db';
import type { CalendarEvent, Exercise, OccurrenceStatus, Session, SetLog, Workout } from '../types';
import { todayKey } from './dates';
import { uid } from './id';
import { findNewPBs } from './pb';

/** Growth-phase mode lowers jump volume (design: "lowers jump volume and load targets"). */
export function adjustForGrowthPhase(workout: Workout, exercises: Map<string, Exercise>): Workout {
  return {
    ...workout,
    blocks: workout.blocks.map((b) => ({
      ...b,
      items: b.items.map((i) =>
        exercises.get(i.exerciseId)?.category === 'plyo' && i.targetReps
          ? { ...i, targetReps: Math.max(1, Math.round(i.targetReps * 0.7)) }
          : i,
      ),
    })),
  };
}

export async function startSession(
  workout: Workout,
  opts: { event?: CalendarEvent; occurrenceDate?: string } = {},
  database: TrainingDB = defaultDb,
): Promise<string> {
  const settings = await getSettings(database);
  const exercises = new Map((await database.exercises.toArray()).map((e) => [e.id, e]));
  const snapshot = settings.growthPhase ? adjustForGrowthPhase(workout, exercises) : workout;
  const session: Session = {
    id: uid('s'),
    workoutId: workout.isTemplate ? undefined : workout.id,
    workoutName: workout.name,
    workoutSnapshot: snapshot,
    eventId: opts.event?.id,
    occurrenceDate: opts.occurrenceDate,
    date: todayKey(),
    startedAt: Date.now(),
  };
  await database.transaction('rw', database.sessions, database.active, async () => {
    await database.sessions.add(session);
    await database.active.put({ id: 'current', sessionId: session.id, blockIndex: 0, stoppedItems: [] });
  });
  return session.id;
}

export async function logSet(log: Omit<SetLog, 'id' | 'at'>, database: TrainingDB = defaultDb): Promise<SetLog> {
  const full: SetLog = { ...log, id: uid('l'), at: Date.now() };
  await database.setLogs.add(full);
  return full;
}

export async function updateSet(id: string, patch: Partial<SetLog>, database: TrainingDB = defaultDb): Promise<void> {
  await database.setLogs.update(id, patch);
}

export async function deleteSet(id: string, database: TrainingDB = defaultDb): Promise<void> {
  await database.setLogs.delete(id);
}

export interface FinishResult {
  session: Session;
  newPBs: Awaited<ReturnType<typeof findNewPBs>>;
}

/** Ends the session: saves effort and load, records PBs, ticks off the calendar event. */
export async function finishSession(
  sessionId: string,
  rpe: number | undefined,
  note: string | undefined,
  database: TrainingDB = defaultDb,
): Promise<FinishResult> {
  return database.transaction(
    'rw',
    [database.sessions, database.setLogs, database.pbs, database.exercises, database.events, database.workouts, database.active],
    async () => {
      const session = await database.sessions.get(sessionId);
      if (!session) throw new Error('Session not found');
      const endedAt = Date.now();
      const minutes = Math.max(1, Math.round((endedAt - session.startedAt) / 60000));
      const updated: Session = { ...session, endedAt, rpe, note: note || undefined, load: rpe ? rpe * minutes : undefined };
      await database.sessions.put(updated);

      const logs = await database.setLogs.where('sessionId').equals(sessionId).toArray();
      const exercises = new Map((await database.exercises.toArray()).map((e) => [e.id, e]));
      const existing = new Map((await database.pbs.toArray()).map((p) => [p.id, p]));
      const newPBs = findNewPBs(logs, exercises, existing, session.date);
      if (newPBs.length) await database.pbs.bulkPut(newPBs);

      if (session.eventId && session.occurrenceDate) {
        await setOccurrence(session.eventId, session.occurrenceDate, 'done', sessionId, database);
      }
      if (session.workoutId) await database.workouts.update(session.workoutId, { lastDoneAt: endedAt });
      await database.active.delete('current');
      return { session: updated, newPBs };
    },
  );
}

export async function discardSession(sessionId: string, database: TrainingDB = defaultDb): Promise<void> {
  await database.transaction('rw', database.sessions, database.setLogs, database.active, async () => {
    await database.setLogs.where('sessionId').equals(sessionId).delete();
    await database.sessions.delete(sessionId);
    await database.active.delete('current');
  });
}

/** Deletes a finished session from history, and rebuilds personal bests without it. */
export async function deleteSession(sessionId: string, database: TrainingDB = defaultDb): Promise<void> {
  await database.transaction('rw', [database.sessions, database.setLogs, database.pbs, database.exercises, database.events], async () => {
    const session = await database.sessions.get(sessionId);
    await database.setLogs.where('sessionId').equals(sessionId).delete();
    await database.sessions.delete(sessionId);
    if (session?.eventId && session.occurrenceDate) await setOccurrence(session.eventId, session.occurrenceDate, 'planned', undefined, database);
    await rebuildPBs(database);
  });
}

export async function rebuildPBs(database: TrainingDB = defaultDb): Promise<void> {
  const sessions = await database.sessions.toArray();
  const exercises = new Map((await database.exercises.toArray()).map((e) => [e.id, e]));
  const pbs = new Map<string, Awaited<ReturnType<typeof findNewPBs>>[number]>();
  for (const s of sessions.filter((x) => x.endedAt).sort((a, b) => a.startedAt - b.startedAt)) {
    const logs = await database.setLogs.where('sessionId').equals(s.id).toArray();
    for (const pb of findNewPBs(logs, exercises, pbs, s.date)) pbs.set(pb.id, pb);
  }
  await database.pbs.clear();
  if (pbs.size) await database.pbs.bulkPut([...pbs.values()]);
}

export async function setOccurrence(
  eventId: string,
  date: string,
  status: OccurrenceStatus,
  sessionId?: string,
  database: TrainingDB = defaultDb,
): Promise<void> {
  const ev = await database.events.get(eventId);
  if (!ev) return;
  const overrides = { ...(ev.overrides ?? {}) };
  if (status === 'planned') delete overrides[date];
  else overrides[date] = { status, sessionId };
  await database.events.update(eventId, { overrides });
}

/** Moves one occurrence to another day. A one-off event moves itself; a repeating one gets a one-off copy. */
export async function moveOccurrence(event: CalendarEvent, from: string, to: string, database: TrainingDB = defaultDb): Promise<void> {
  if (event.repeat.kind === 'none') {
    await database.events.update(event.id, { date: to, overrides: {} });
    return;
  }
  await database.transaction('rw', database.events, async () => {
    const overrides = { ...(event.overrides ?? {}), [from]: { status: 'moved' as const, movedTo: to } };
    await database.events.update(event.id, { overrides });
    await database.events.add({
      ...event,
      id: uid('e'),
      date: to,
      repeat: { kind: 'none' },
      overrides: {},
      createdAt: Date.now(),
    });
  });
}
